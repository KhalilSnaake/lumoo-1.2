<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Zone de livraison : un prix, et éventuellement un seuil de livraison offerte qui lui est propre. */
#[Fillable(['name', 'fee', 'free_from', 'is_active', 'sort_order'])]
class DeliveryZone extends Model
{
    protected function casts(): array
    {
        return [
            'fee' => 'integer',
            'free_from' => 'integer',
            'is_active' => 'boolean',
            'sort_order' => 'integer',
        ];
    }

    public function districts(): HasMany
    {
        return $this->hasMany(DeliveryDistrict::class);
    }
}
