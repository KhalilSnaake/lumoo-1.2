<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Adresse de livraison enregistrée par un client. Rien n'est rempli en masse : AddressBook pose
 * chaque champ, et lui seul change l'adresse par défaut.
 */
class UserAddress extends Model
{
    public const MAX_PER_USER = 10;

    protected $guarded = ['*'];

    protected function casts(): array
    {
        return [
            'is_default' => 'boolean',
            'gps_lat' => 'float',
            'gps_lng' => 'float',
            'delivery_district_id' => 'integer',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
