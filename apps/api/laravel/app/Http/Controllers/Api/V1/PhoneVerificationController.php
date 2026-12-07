<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\PhoneVerification;
use App\Support\PhoneCode\CodeSender;
use App\Support\PhoneNumber;
use App\Support\WaitDelay;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * Code à 6 chiffres envoyé par WhatsApp. Il sert à se connecter (POST /auth/phone/login) ou à
 * vérifier le numéro du compte connecté (POST /auth/me/phone). Commander exige une connexion.
 */
class PhoneVerificationController extends Controller
{
    /** Le front demande si le numéro du compte doit être vérifié avant de commander. */
    public function requirements(): JsonResponse
    {
        return response()->json(['required' => (bool) config('lumoo.phone.required')]);
    }

    /**
     * Envoi d'un code. Limites (en plus de celle de la route par adresse IP, large à cause du NAT
     * des opérateurs mobiles) :
     * - un code envoyé il y a moins de `resend_seconds` (même déjà utilisé ou « brûlé » par 5 essais
     *   faux) n'est pas remplacé : 204 sans nouvel envoi (même réponse qu'un envoi : on ne révèle pas
     *   qu'un code est en cours) ;
     * - par couple (numéro, IP) : un tiers qui insiste n'épuise que SON quota pour ce numéro ;
     * - par numéro et par jour, toutes origines : plafond de coût.
     */
    public function sendCode(Request $request, CodeSender $sender): Response|JsonResponse
    {
        $phone = self::phone($request);

        if (PhoneVerification::where('phone', $phone)->first()?->hasRecentCode((int) config('lumoo.phone.resend_seconds'))) {
            return response()->noContent();
        }

        $limits = [
            'phone-send:'.$phone.'|'.$request->ip() => [(int) config('lumoo.phone.max_sends_per_phone_ip_hour'), 3600],
            'phone-send-day:'.$phone => [(int) config('lumoo.phone.max_sends_per_phone_day'), 86400],
        ];
        foreach ($limits as $key => [$max]) {
            if (RateLimiter::tooManyAttempts($key, $max)) {
                return response()->json([
                    'message' => 'Trop de codes demandés pour ce numéro. Réessayez '.WaitDelay::human(RateLimiter::availableIn($key)).'.',
                ], 429);
            }
        }

        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $sent = DB::transaction(function () use ($phone, $code) {
            // Verrou : deux demandes simultanées ne déclenchent pas deux envois.
            $record = PhoneVerification::where('phone', $phone)->lockForUpdate()->first();
            if ($record?->hasRecentCode((int) config('lumoo.phone.resend_seconds'))) {
                return false;
            }

            PhoneVerification::updateOrCreate(['phone' => $phone], [
                'code_hash' => PhoneVerification::hashCode($phone, $code),
                'code_expires_at' => now()->addMinutes((int) config('lumoo.phone.code_minutes')),
                'code_sent_at' => now(),
                'attempts' => 0,
            ]);

            return true;
        });

        if (! $sent) {
            return response()->noContent();
        }

        foreach ($limits as $key => [, $decay]) {
            RateLimiter::hit($key, $decay);
        }

        try {
            $sender->send($phone, $code);
        } catch (Throwable $e) {
            report($e);
            PhoneVerification::where('phone', $phone)->update(['code_hash' => null, 'code_expires_at' => null, 'code_sent_at' => null]);

            return response()->json(['message' => "Impossible d'envoyer le code pour le moment. Réessayez dans quelques minutes."], 503);
        }

        return response()->noContent();
    }

    public static function phone(Request $request): string
    {
        $raw = $request->validate(['phone' => ['required', 'string', 'max:30']])['phone'];

        return PhoneNumber::normalize($raw)
            ?? throw ValidationException::withMessages(['phone' => 'Saisissez un numéro de téléphone complet (8 chiffres au Mali, ou l’indicatif du pays : +33…).']);
    }
}
