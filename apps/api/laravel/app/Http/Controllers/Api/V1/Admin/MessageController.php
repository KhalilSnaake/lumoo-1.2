<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\ContactMessageResource;
use App\Models\ContactMessage;
use App\Notifications\ContactReply;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Notification;

/** Messages du formulaire de contact, côté admin. */
class MessageController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $request->validate(['per_page' => ['nullable', 'integer', 'min:1', 'max:200']]);

        return ContactMessageResource::collection(
            ContactMessage::orderByDesc('created_at')->orderByDesc('id')->paginate($request->integer('per_page', 50)),
        );
    }

    public function update(Request $request, ContactMessage $message): ContactMessageResource
    {
        $data = $request->validate(['is_read' => ['required', 'boolean']]);
        $message->is_read = $data['is_read'];
        $message->save();

        return new ContactMessageResource($message);
    }

    /** Réponse par e-mail à l'expéditeur ; la réponse est gardée avec le message. */
    public function reply(Request $request, ContactMessage $message): ContactMessageResource
    {
        $data = $request->validate(['response' => ['required', 'string', 'min:2', 'max:5000']]);

        Notification::route('mail', $message->email)->notify(new ContactReply($message, $data['response']));

        $message->response = $data['response'];
        $message->responded_at = now();
        $message->responded_by = $request->user()->id;
        $message->is_read = true;
        $message->save();

        return new ContactMessageResource($message);
    }

    public function destroy(ContactMessage $message): Response
    {
        $message->delete();

        return response()->noContent();
    }
}
