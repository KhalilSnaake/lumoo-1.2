<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\OrderItemResource;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Models\PaymentMethod;
use App\Models\PhoneVerification;
use App\Support\OrderCart;
use App\Support\PhoneNumber;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class OrderController extends Controller
{
    public const PHONE_REGEX = 'regex:/^\+?[0-9 ]{8,16}$/';

    /**
     * Passage de commande, connecté ou invité.
     * Le client n'envoie que produits, quantités et coordonnées : numéro, prix, total
     * et code de livraison sont calculés ici.
     */
    public function store(Request $request): JsonResponse
    {
        // Route publique : on regarde quand même si une session ou un jeton est présent.
        $user = $request->user('sanctum');
        if ($user?->blocked) {
            abort(423, 'Votre compte est bloqué. Contactez Lumoo.');
        }

        $data = $request->validate([
            ...OrderCart::rules(),
            'device_id' => ['nullable', 'string', 'max:100'],
            'customer_name' => ['required', 'string', 'min:2', 'max:120'],
            'customer_phone' => ['required', 'string', self::PHONE_REGEX],
            'address' => ['required', 'string', 'min:3', 'max:500'],
            'city' => ['required', 'string', 'min:2', 'max:100'],
            'gps_lat' => ['nullable', 'numeric', 'between:-90,90'],
            'gps_lng' => ['nullable', 'numeric', 'between:-180,180'],
            'payment_method' => [
                'required', 'string',
                Rule::exists('payment_methods', 'id')->where('enabled', true),
            ],
            'payment_phone' => ['nullable', 'string', self::PHONE_REGEX],
        ], [
            'payment_method.exists' => "Ce moyen de paiement n'est pas disponible.",
        ]);

        // Sans connexion : le numéro doit TOUJOURS avoir été vérifié par code WhatsApp (le site et
        // l'application connectent d'ailleurs le client juste après le code : la commande est alors
        // rattachée à son compte). Connecté : seulement si PHONE_VERIFICATION_REQUIRED est activé ;
        // le numéro vérifié du compte suffit alors.
        if (! $user || config('lumoo.phone.required')) {
            $phone = PhoneNumber::normalizeMali($data['customer_phone']);
            $verified = $phone && (
                ($user?->hasVerifiedPhone() && $user->phone === $phone) || PhoneVerification::isVerified($phone)
            );
            if (! $verified) {
                throw ValidationException::withMessages([
                    'customer_phone' => 'Vérifiez votre numéro avec le code reçu par WhatsApp avant de commander.',
                ]);
            }
        }

        ['lines' => $lines, 'total' => $total] = OrderCart::price($data['items']);

        $order = DB::transaction(function () use ($data, $lines, $total, $user) {
            $order = new Order(collect($data)->except('items')->all());
            $order->id = Order::newId();
            $order->user_id = $user?->id;
            $order->payment_phone = $data['payment_phone'] ?? '';
            $order->total_price = $total;
            $order->status = Order::STATUS_PENDING;
            $order->delivery_code = Order::newDeliveryCode();
            $order->save();
            $order->items()->createMany($lines);

            return $order;
        });

        // Le code est montré une fois au client (invité compris) : il le donnera au livreur.
        return (new OrderResource($order->load('items')))
            ->revealDeliveryCode()
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Suivi par numéro (invité compris).
     * Numéro seul → vue limitée (statut, articles, total, ville) ; numéro + bon code → vue complète
     * (nom, adresse, GPS, livreur). Le code de livraison n'est JAMAIS renvoyé ici.
     * Numéro inconnu ou code faux : même réponse 404, pour ne rien révéler.
     *
     * Codes faux comptés PAR COMMANDE, dans un compteur dédié (track_code_attempts), distinct
     * de celui du livreur : un inconnu ne peut ni deviner le code par cette route, ni bloquer
     * la remise du colis. Après Order::MAX_TRACK_CODE_ATTEMPTS échecs, la vue complète est
     * refusée (429, même avec le bon code) pendant Order::TRACK_LOCK_HOURS heures ;
     * la vue limitée (numéro seul) reste disponible.
     */
    public function track(Request $request): JsonResponse
    {
        $data = $request->validate([
            'order_id' => ['required', 'string', 'max:40'],
            'delivery_code' => ['nullable', 'string', 'regex:/^\d{4}$/'],
        ]);

        $id = strtoupper(trim($data['order_id']));
        $code = $data['delivery_code'] ?? null;
        $notFound = fn () => response()->json(['message' => 'Commande introuvable. Vérifiez le numéro et le code.'], 404);

        if ($code === null) {
            $order = Order::with('items')->find($id);

            return $order
                ? response()->json(['data' => [...$this->trackBase($order), 'limited' => true]])
                : $notFound();
        }

        return DB::transaction(function () use ($id, $code, $notFound) {
            // Verrou de ligne : des essais simultanés ne peuvent pas dépasser la limite.
            $order = Order::whereKey($id)->lockForUpdate()->first();
            if (! $order) {
                return $notFound();
            }

            if ($order->track_locked_until?->isFuture()) {
                return response()->json([
                    'message' => 'Trop de codes incorrects pour cette commande. Le suivi détaillé est bloqué pendant '
                        .Order::TRACK_LOCK_HOURS.' heures. Le suivi par numéro seul reste disponible.',
                ], 429);
            }

            $attempts = $order->track_locked_until !== null ? 0 : $order->track_code_attempts; // blocage expiré : nouvelle série
            $counter = ['track_code_attempts' => $attempts, 'track_locked_until' => null];

            $codeOk = hash_equals($order->delivery_code, $code);
            if (! $codeOk) {
                $counter['track_code_attempts'] = $attempts + 1;
                if ($counter['track_code_attempts'] >= Order::MAX_TRACK_CODE_ATTEMPTS) {
                    $counter['track_locked_until'] = now()->addHours(Order::TRACK_LOCK_HOURS);
                }
            }

            // Compteur technique : mise à jour directe, sans toucher updated_at ni déclencher
            // les notifications « commande modifiée ».
            if ($counter['track_code_attempts'] !== $order->track_code_attempts || $order->track_locked_until !== null) {
                Order::whereKey($order->id)->toBase()->update($counter);
            }

            if (! $codeOk) {
                return $notFound();
            }

            $order->load(['items', 'livreur']);

            return response()->json(['data' => [
                ...$this->trackBase($order),
                'limited' => false,
                'customer_name' => $order->customer_name,
                'address' => $order->address,
                'gps_lat' => $order->gps_lat,
                'gps_lng' => $order->gps_lng,
                'livreur' => $order->livreur ? ['name' => $order->livreur->name, 'phone' => $order->livreur->phone] : null,
            ]]);
        });
    }

    /** Champs du suivi sans aucune donnée personnelle (ni nom, ni adresse, ni GPS, ni téléphone). */
    private function trackBase(Order $order): array
    {
        return [
            'id' => $order->id,
            'status' => $order->status,
            'city' => $order->city,
            'payment_method' => $order->payment_method,
            'total_price' => $order->total_price,
            'created_at' => $order->created_at?->toIso8601String(),
            'items' => OrderItemResource::collection($order->items),
        ];
    }

    /** Commandes du client connecté. */
    public function index(Request $request): AnonymousResourceCollection
    {
        $request->validate(['per_page' => ['nullable', 'integer', 'min:1', 'max:200']]);

        return OrderResource::collection(
            $request->user()->orders()
                ->with(['items', 'livreur'])
                ->latest()
                ->paginate($request->integer('per_page', 50)),
        );
    }

    /** Détail d'une commande du client connecté (404 si elle n'est pas à lui). */
    public function show(Request $request, string $id): OrderResource
    {
        $order = $request->user()->orders()->with(['items', 'livreur'])->findOrFail(strtoupper($id));

        return new OrderResource($order);
    }
}
