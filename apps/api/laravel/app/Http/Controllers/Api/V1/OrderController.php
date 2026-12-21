<?php

namespace App\Http\Controllers\Api\V1;

use App\Support\AddressBook;
use App\Http\Controllers\Controller;
use App\Http\Resources\OrderItemResource;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Models\PaymentMethod;
use App\Support\Delivery\DeliveryPricing;
use App\Support\Delivery\DeliverySchedule;
use App\Support\Delivery\DeliverySettings;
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
     * Passage de commande, toujours connecté (auth:sanctum + not_blocked : un compte bloqué reçoit 423).
     * Un visiteur se connecte d'abord par le code WhatsApp (POST /auth/phone/login), ce qui rattache
     * la commande à son compte. Le client n'envoie que produits, quantités et coordonnées : numéro,
     * prix, total et code de livraison sont calculés ici.
     */
    public function store(Request $request): JsonResponse
    {
        $user = $request->user();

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
            // Ajouter cette adresse au carnet du client (ignoré si elle y est déjà ou s'il est plein).
            'save_address' => ['sometimes', 'boolean'],
            'address_label' => ['sometimes', 'nullable', 'string', 'max:40'],
            // Livraison (onglet Livraison de la console) : quartier si les zones sont activées,
            // créneau (modèle + date) si les créneaux sont activés. Frais calculés ici.
            'delivery_district_id' => ['nullable', 'integer'],
            'delivery_slot_id' => ['nullable', 'integer', 'required_with:delivery_date'],
            'delivery_date' => ['nullable', 'date_format:Y-m-d', 'required_with:delivery_slot_id'],
        ], [
            'payment_method.exists' => "Ce moyen de paiement n'est pas disponible.",
        ]);

        // PHONE_VERIFICATION_REQUIRED : le numéro de la commande doit être le numéro VÉRIFIÉ du compte.
        if (config('lumoo.phone.required')) {
            $phone = PhoneNumber::normalize($data['customer_phone']);
            if (! $phone || ! $user->hasVerifiedPhone() || $user->phone !== $phone) {
                throw ValidationException::withMessages([
                    'customer_phone' => 'Vérifiez votre numéro avec le code reçu par WhatsApp avant de commander.',
                ]);
            }
        }

        // Orange Money, Moov Money ou Wave réglés sur « en ligne » : paiement par NG Pay.
        $payOnline = PaymentMethod::whereKey($data['payment_method'])->value('type') === PaymentMethod::TYPE_ONLINE;
        if ($payOnline && ! OnlinePaymentController::available()) {
            throw ValidationException::withMessages([
                'payment_method' => "Le paiement en ligne n'est pas disponible pour le moment. Choisissez un autre moyen de paiement.",
            ]);
        }

        ['lines' => $lines, 'total' => $total] = OrderCart::price($data['items']);

        // Livraison : minimum de commande, quartier livrable, frais (serveur seul juge).
        $now = DeliverySettings::now();
        DeliveryPricing::assertMinimum($total);
        $district = DeliveryPricing::district(isset($data['delivery_district_id']) ? (int) $data['delivery_district_id'] : null);
        $quote = DeliveryPricing::quote($district, $total, $now);
        $wantsSlot = isset($data['delivery_slot_id']);
        if (DeliverySettings::get('slots_enabled') && ! $wantsSlot && ! DeliverySettings::get('asap_enabled')) {
            throw ValidationException::withMessages(['delivery_slot_id' => 'Choisissez un créneau de livraison.']);
        }

        $order = DB::transaction(function () use ($data, $lines, $total, $user, $payOnline, $district, $quote, $wantsSlot, $now) {
            $order = new Order(collect($data)->except([
                'items', 'save_address', 'address_label', 'delivery_district_id', 'delivery_slot_id', 'delivery_date',
            ])->all());
            $order->id = Order::newId();
            $order->user_id = $user->id;
            $order->pay_online = $payOnline;
            $order->payment_phone = $data['payment_phone'] ?? '';
            $order->total_price = $total;
            $order->delivery_district = $district?->name ?? '';
            $order->delivery_zone = $quote['zone'] ?? '';
            $order->delivery_fee = $quote['fee'];
            // Créneaux éteints : un créneau envoyé par une ancienne version de l'appli est ignoré.
            if ($wantsSlot && DeliverySettings::get('slots_enabled')) {
                // Verrou sur le créneau jusqu'à la fin de la transaction : capacité jamais dépassée.
                $slot = DeliverySchedule::reserve((int) $data['delivery_slot_id'], $data['delivery_date'], $now);
                $order->delivery_slot_id = $slot['slot']->id;
                $order->delivery_slot_start = $slot['start']->utc();
                $order->delivery_slot_end = $slot['end']->utc();
            }
            $order->status = Order::STATUS_PENDING;
            $order->delivery_code = Order::newDeliveryCode();
            $order->save();
            $order->items()->createMany($lines);
            if (! empty($data['save_address'])) {
                AddressBook::remember($user, $data);
            }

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
            'delivery_fee' => $order->delivery_fee,
            'amount_due' => $order->amountDue(),
            'delivery_slot' => $order->deliverySlotPayload(),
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
