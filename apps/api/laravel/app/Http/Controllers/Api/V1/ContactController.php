<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\ContactMessage;
use App\Support\Notifier;
use App\Support\PersonName;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Formulaire de contact public (fréquence limitée : limiteur « contact »). */
class ContactController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => PersonName::rules('required'),
            'email' => ['required', 'string', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:30'],
            'subject' => ['nullable', 'string', 'max:200'],
            'message' => ['required', 'string', 'min:5', 'max:5000'],
            // Prévu pour Cloudflare Turnstile ; ignoré tant que le captcha n'est pas activé côté API.
            'captcha_token' => ['nullable', 'string', 'max:2048'],
        ]);

        $message = ContactMessage::create($data);
        Notifier::contactReceived($message);

        return response()->json(['message' => 'Message envoyé. Nous vous répondrons rapidement.'], 201);
    }
}
