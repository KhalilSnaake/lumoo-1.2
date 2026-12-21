<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Quartier. Livrable seulement s'il est actif et rattaché à une zone active. */
#[Fillable(['name', 'commune', 'delivery_zone_id', 'is_active'])]
class DeliveryDistrict extends Model
{
    protected function casts(): array
    {
        return ['is_active' => 'boolean', 'delivery_zone_id' => 'integer'];
    }

    public function zone(): BelongsTo
    {
        return $this->belongsTo(DeliveryZone::class, 'delivery_zone_id');
    }

    public function isDeliverable(): bool
    {
        return $this->is_active && $this->zone !== null && $this->zone->is_active;
    }
}
