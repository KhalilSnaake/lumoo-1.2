<?php

namespace App\Support\PhoneCode;

use Illuminate\Support\Facades\Log;

/** Développement : le code est écrit dans storage/logs au lieu d'être envoyé. Jamais en production. */
final class LogCodeSender implements CodeSender
{
    public function send(string $phone, string $code): void
    {
        Log::info("Code de vérification pour {$phone} : {$code}");
    }
}
