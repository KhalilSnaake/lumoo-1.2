<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Ligne de commande : copie figée du produit (nom, prix, unité) au moment de la commande. */
#[Fillable(['product_id', 'name', 'emoji', 'price', 'quantity', 'unit'])]
class OrderItem extends Model
{
    public $timestamps = false;

    protected function casts(): array
    {
        return [
            'product_id' => 'integer',
            'price' => 'integer',
            'quantity' => 'integer',
            // Fournisseur retenu et prix d'achat figé (console seulement, jamais renvoyés au client).
            'supplier_id' => 'integer',
            'purchase_price' => 'integer',
        ];
    }

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class);
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }
}
