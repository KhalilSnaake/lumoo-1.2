<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\PhoneVerification;
use App\Support\PhoneCode\CodeSender;
use App\Support\PhoneNumber;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * Vérification d'un numéro de téléphone par un code à 6 chiffres envoyé par WhatsApp.
 * Un numéro vérifié le reste `lumoo.phone.verified_days` jours ; une commande l'exige seulement si
 * `lumoo.phone.required` est activé (PHONE_VERIFICATION_REQUIRED).
 */
class PhoneVerificationController extends Controller
{
    /** Le front demande si l'étape de vérification doit être affichée. */
    public function requirements(): JsonResponse
    {
        return response()->json(['required' => (bool) config('lumoo.phone.required')]);
    }

    public function sendCode(Request $request, CodeSender $sender): Response|JsonResponse
    {
        $phone = $this->phone($request);

        // Limite par numéro (en plus de la limite par IP de la route) : on ne peut pas inonder un client.
        $key = 'phone-send:'.$phone;
        $max = (int) config('lumoo.phone.max_sends_per_hour');
        if (RateLimiter::tooManyAttempts($key, $max)) {
            $minutes = (int) ceil(RateLimiter::availableIn($key) / 60);

            return response()->json(['message' => "Trop de codes demandés pour ce numéro. Réessayez dans {$minutes} min."], 429);
        }
        RateLimiter::hit($key, 3600);

        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        PhoneVerification::updateOrCreate(['phone' => $phone], [
            'code_hash' => PhoneVerification::hashCode($phone, $code),
            'code_expires_at' => now()->addMinutes((int) config('lumoo.phone.code_minutes')),
            'attempts' => 0,
        ]);

        try {
            $sender->send($phone, $code);
        } catch (Throwable $e) {
            report($e);
            PhoneVerification::where('phone', $phone)->update(['code_hash' => null, 'code_expires_at' => null]);

            return response()->json(['message' => "Impossible d'envoyer le code pour le moment. Réessayez dans quelques minutes."], 503);
        }

        return response()->noContent();
    }

    /** Le numéro est-il déjà vérifié ? Évite de redemander un code à un client qui revient. */
    public function status(Request $request): JsonResponse
    {
        return response()->json(['verified' => PhoneVerification::isVerified($this->phone($request))]);
    }

    public function verify(Request $request): JsonResponse
    {
        $phone = $this->phone($request);
        $code = $request->validate(['code' => ['required', 'string', 'digits:6']])['code'];

        $record = PhoneVerification::where('phone', $phone)->first();

        if (! $record?->code_hash || ! $record->code_expires_at || $record->code_expires_at->isPast()) {
            throw ValidationException::withMessages(['code' => 'Code expiré. Demandez un nouveau code.']);
        }

        if ($record->attempts >= PhoneVerification::MAX_ATTEMPTS) {
            $record->update(['code_hash' => null, 'code_expires_at' => null]);
            throw ValidationException::withMessages(['code' => 'Trop d\'essais. Demandez un nouveau code.']);
        }

        if (! hash_equals($record->code_hash, PhoneVerification::hashCode($phone, $code))) {
            $record->increment('attempts');

            return response()->json([
                'verified' => false,
                'attempts_left' => max(0, PhoneVerification::MAX_ATTEMPTS - $record->attempts),
            ]);
        }

        // Le code ne sert qu'une fois.
        $record->update(['verified_at' => now(), 'code_hash' => null, 'code_expires_at' => null, 'attempts' => 0]);

        return response()->json(['verified' => true]);
    }

    private function phone(Request $request): string
    {
        $raw = $request->validate(['phone' => ['required', 'string', 'max:30']])['phone'];

        return PhoneNumber::normalizeMali($raw)
            ?? throw ValidationException::withMessages(['phone' => 'Saisissez un numéro malien valide à 8 chiffres.']);
    }
}
