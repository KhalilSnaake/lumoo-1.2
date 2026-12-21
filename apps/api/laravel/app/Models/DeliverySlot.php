<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/**
 * Modèle de créneau, répété chaque semaine le même jour (1 = lundi … 7 = dimanche).
 * Heures « HH:MM », heure de Bamako. capacity null = sans limite ; lead_minutes null = délai général.
 */
#[Fillable(['weekday', 'starts_at', 'ends_at', 'capacity', 'lead_minutes', 'is_active'])]
class DeliverySlot extends Model
{
    protected function casts(): array
    {
        return [
            'weekday' => 'integer',
            'capacity' => 'integer',
            'lead_minutes' => 'integer',
            'is_active' => 'boolean',
        ];
    }
}
