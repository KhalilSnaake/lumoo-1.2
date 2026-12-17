<?php

namespace App\Models;

use App\Support\PublicImage;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

#[Fillable([
    'category_id', 'name', 'description', 'price', 'promo_price', 'unit', 'image_url', 'labels',
    'stock_quantity', 'bg_color', 'in_stock', 'published', 'is_popular',
])]
class Product extends Model
{
    /** Une image de l'API est toujours enregistrée avec l'adresse canonique (voir PublicImage). */
    protected function imageUrl(): Attribute
    {
        return Attribute::make(set: fn (?string $value) => PublicImage::toStored($value));
    }

    protected function casts(): array
    {
        return [
            'price' => 'integer',
            'promo_price' => 'integer',
            'stock_quantity' => 'integer',
            'in_stock' => 'boolean',
            'published' => 'boolean',
            'is_popular' => 'boolean',
        ];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    /**
     * Adresse lisible de la page produit : « riz-parfume-25-kg-12 » (nom + identifiant).
     * Seul l'identifiant final sert à retrouver le produit ; le nom aide Google et le client.
     */
    public function slug(): string
    {
        return (Str::slug($this->name) ?: 'produit').'-'.$this->id;
    }

    /** Produits visibles dans le catalogue public. */
    public function scopePublished(Builder $query): void
    {
        $query->where('published', true);
    }

    /**
     * Prix réellement facturé : le prix promo s'il est valide, sinon le prix normal.
     * C'est CE prix que l'API utilisera pour calculer le total des commandes.
     */
    public function effectivePrice(): int
    {
        return $this->promo_price !== null && $this->promo_price > 0 && $this->promo_price < $this->price
            ? $this->promo_price
            : $this->price;
    }
}
