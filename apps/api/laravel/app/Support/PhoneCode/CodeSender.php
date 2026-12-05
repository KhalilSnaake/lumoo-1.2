<?php

namespace App\Support\PhoneCode;

interface CodeSender
{
    /** Envoie le code au numéro (format +223XXXXXXXX). Lève une exception si l'envoi échoue. */
    public function send(string $phone, string $code): void;
}
