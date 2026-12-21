<?php

namespace App\Models;

use App\Support\Delivery\DeliverySchedule;
use App\Support\Delivery\DeliverySettings;
use App\Support\Notifier;
use App\Support\PhoneNumber;
use App\Support\PrivateFile;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Commande. Seules les coordonnées du client sont remplissables en masse :
 * numéro, total, statut, code de livraison, livreur et client sont affectés
 * explicitement par le serveur.
 */
#[Fillable([
    'device_id', 'customer_name', 'customer_phone', 'address', 'city',
    'gps_lat', 'gps_lng', 'payment_method', 'payment_phone',
])]
#[Hidden(['delivery_code', 'delivery_code_attempts', 'track_code_attempts', 'track_locked_until', 'payment_proof_path'])]
class Order extends Model
{
    public const STATUS_PENDING = 'en_attente';
    public const STATUS_CONFIRMED = 'confirmee';
    public const STATUS_PREPARING = 'en_preparation';
    public const STATUS_DELIVERING = 'en_livraison';
    public const STATUS_DELIVERED = 'livree';
    public const STATUS_CANCELLED = 'annulee';

    public const STATUSES = [
        self::STATUS_PENDING, self::STATUS_CONFIRMED, self::STATUS_PREPARING,
        self::STATUS_DELIVERING, self::STATUS_DELIVERED, self::STATUS_CANCELLED,
    ];

    /** Statuts où les articles peuvent encore être modifiés par l'admin. */
    public const EDITABLE_STATUSES = [self::STATUS_PENDING, self::STATUS_CONFIRMED, self::STATUS_PREPARING];

    /** Nombre d'essais de code de livraison autorisés. */
    public const MAX_DELIVERY_CODE_ATTEMPTS = 5;

    /**
     * Suivi public : codes faux tolérés par commande avant de bloquer la vue complète,
     * et durée du blocage (le compteur repart de zéro à son expiration).
     */
    public const MAX_TRACK_CODE_ATTEMPTS = 5;
    public const TRACK_LOCK_HOURS = 24;

    public $incrementing = false;

    protected $keyType = 'string';

    /** Numéro toujours enregistré au format international (+22370112233) ; texte non valide : tel quel. */
    protected function customerPhone(): Attribute
    {
        return Attribute::make(set: fn (mixed $value) => PhoneNumber::forStorage($value));
    }

    protected function casts(): array
    {
        return [
            'total_price' => 'integer',
            'gps_lat' => 'float',
            'gps_lng' => 'float',
            'delivery_code_attempts' => 'integer',
            'track_code_attempts' => 'integer',
            'track_locked_until' => 'datetime',
            'delivered_at' => 'datetime',
            'payment_proof_uploaded_at' => 'datetime',
            'paid_at' => 'datetime',
            'pay_online' => 'boolean',
            'delivery_fee' => 'integer',
            'delivery_slot_id' => 'integer',
            'delivery_slot_start' => 'datetime',
            'delivery_slot_end' => 'datetime',
        ];
    }

    /** Montant à payer : articles (total_price) + frais de livraison figés à la commande. */
    public function amountDue(): int
    {
        return (int) $this->total_price + (int) $this->delivery_fee;
    }

    /** Créneau de livraison pour les réponses de l'API (null : pas de créneau choisi). */
    public function deliverySlotPayload(): ?array
    {
        if (! $this->delivery_slot_start || ! $this->delivery_slot_end) {
            return null;
        }
        $start = $this->delivery_slot_start->toImmutable()->setTimezone(DeliverySettings::TIMEZONE);
        $end = $this->delivery_slot_end->toImmutable()->setTimezone(DeliverySettings::TIMEZONE);

        return [
            'id' => $this->delivery_slot_id,
            'start' => $start->toIso8601String(),
            'end' => $end->toIso8601String(),
            'label' => DeliverySchedule::label($start, $end),
        ];
    }

    protected static function booted(): void
    {
        // Notifications : un seul endroit, quel que soit le chemin (admin, livreur, client).
        static::created(fn (Order $order) => Notifier::orderCreated($order));

        static::updated(function (Order $order) {
            if ($order->wasChanged('livreur_id') && $order->livreur_id) {
                Notifier::orderAssigned($order);
            }
            if ($order->wasChanged('status')) {
                Notifier::orderStatusChanged($order);
            }
        });

        // Commande supprimée : sa preuve de paiement (disque privé) part avec.
        static::deleted(fn (Order $order) => PrivateFile::delete($order->payment_proof_path));
    }

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    /** Liens de paiement en ligne demandés pour cette commande (NG Pay). */
    public function onlinePayments(): HasMany
    {
        return $this->hasMany(OnlinePayment::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function livreur(): BelongsTo
    {
        return $this->belongsTo(User::class, 'livreur_id');
    }

    public function isDelivered(): bool
    {
        return $this->status === self::STATUS_DELIVERED;
    }

    /**
     * Numéro de commande : horodatage + 8 caractères tirés d'un générateur cryptographique.
     * Le suivi « numéro seul » repose sur le fait qu'il est impossible à deviner.
     */
    public static function newId(): string
    {
        $alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // sans I, L, O, U : lisible au téléphone
        $random = '';
        for ($i = 0; $i < 8; $i++) {
            $random .= $alphabet[random_int(0, strlen($alphabet) - 1)];
        }

        return 'LUM-'.strtoupper(base_convert((string) (int) (microtime(true) * 1000), 10, 36)).'-'.$random;
    }

    /** Code de livraison à 4 chiffres, tiré d'un générateur cryptographique. */
    public static function newDeliveryCode(): string
    {
        return (string) random_int(1000, 9999);
    }
}
