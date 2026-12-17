<?php

namespace App\Http\Resources;

use App\Support\PublicImage;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Product */
class ProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            // Adresse de la page produit sur la boutique : /produit/{slug}.
            'slug' => $this->slug(),
            'description' => $this->description ?? '',
            'price' => $this->price,
            'promo_price' => $this->promo_price,
            'unit' => $this->unit,
            'category_id' => $this->category_id,
            'category' => new CategoryResource($this->whenLoaded('category')),
            'image_url' => PublicImage::forRequest($this->image_url),
            // Copie de 400 px pour les cartes (null si absente) : le site la propose via srcset.
            'image_thumb_url' => PublicImage::thumbForRequest($this->image_url),
            'labels' => $this->labels,
            'stock_quantity' => $this->stock_quantity,
            'bg_color' => $this->bg_color,
            'in_stock' => $this->in_stock,
            'published' => $this->published,
            'is_popular' => $this->is_popular,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
