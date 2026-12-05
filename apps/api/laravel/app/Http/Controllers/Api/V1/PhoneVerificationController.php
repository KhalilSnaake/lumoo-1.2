<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\PhoneVerification;
use App\Support\PhoneAccounts;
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
        $phone = self::phone($request);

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

    public function verify(Request $request): JsonResponse
    {
        $phone = self::phone($request);
        $code = $request->validate(['code' => ['required', 'string', 'digits:6']])['code'];

        return response()->json(PhoneAccounts::consumeCode($phone, $code));
    }

    public static function phone(Request $request): string
    {
        $raw = $request->validate(['phone' => ['required', 'string', 'max:30']])['phone'];

        return PhoneNumber::normalizeMali($raw)
            ?? throw ValidationException::withMessages(['phone' => 'Saisissez un numéro malien valide à 8 chiffres.']);
    }
}
