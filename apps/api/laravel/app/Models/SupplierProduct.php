<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Prix d'achat d'un produit chez un fournisseur, et sa disponibilité. */
#[Fillable(['supplier_id', 'product_id', 'purchase_price', 'is_available'])]
class SupplierProduct extends Model
{
    protected function casts(): array
    {
        return [
            'supplier_id' => 'integer',
            'product_id' => 'integer',
            'purchase_price' => 'integer',
            'is_available' => 'boolean',
        ];
    }

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class);
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }
}
