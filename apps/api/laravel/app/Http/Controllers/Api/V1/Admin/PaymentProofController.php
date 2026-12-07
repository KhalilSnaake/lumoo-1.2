<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Support\PrivateFile;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Preuve de paiement d'une commande (capture Wave / Orange Money…), déposée par l'admin.
 * Stockée sur le disque privé, lisible seulement par un lien signé de quelques minutes.
 */
class PaymentProofController extends Controller
{
    public function store(Request $request, string $id): OrderResource
    {
        $order = Order::findOrFail(strtoupper($id));
        $request->validate(['file' => PrivateFile::rules(required: true)]);

        $file = $request->file('file');
        $old = $order->payment_proof_path;

        $order->payment_proof_path = PrivateFile::store($file, "payment-proofs/{$order->id}");
        $order->payment_proof_file_name = self::displayName($file->getClientOriginalName());
        $order->payment_proof_uploaded_at = now();
        $order->save();

        PrivateFile::delete($old); // après l'enregistrement : jamais de commande sans fichier

        return new OrderResource($order->load(['items', 'livreur']));
    }

    public function show(string $id): JsonResponse
    {
        $order = Order::findOrFail(strtoupper($id));
        $document = PrivateFile::describe($order->payment_proof_path);
        abort_if($document === null, 404, "Cette commande n'a pas de preuve de paiement.");

        return response()->json($document);
    }

    public function destroy(string $id): OrderResource
    {
        $order = Order::findOrFail(strtoupper($id));
        $old = $order->payment_proof_path;

        $order->payment_proof_path = null;
        $order->payment_proof_file_name = null;
        $order->payment_proof_uploaded_at = null;
        $order->save();
        PrivateFile::delete($old);

        return new OrderResource($order->load(['items', 'livreur']));
    }

    /** Nom affiché à l'admin : sans chemin ni caractères de contrôle (le fichier, lui, a un nom aléatoire). */
    private static function displayName(string $name): string
    {
        $clean = preg_replace('/[\x00-\x1F\x7F]/u', '', basename(str_replace('\\', '/', $name))) ?? '';

        return mb_substr($clean !== '' ? $clean : 'preuve', 0, 200);
    }
}
