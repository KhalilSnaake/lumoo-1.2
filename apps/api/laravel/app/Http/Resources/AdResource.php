<?php

namespace App\Http\Resources;

use App\Support\PublicImage;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Ad */
class AdResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'image_url' => PublicImage::forRequest($this->image_url),
            // Copie de 800 px pour les petits écrans (null si absente) : le site la propose via srcset.
            'image_thumb_url' => PublicImage::thumbForRequest($this->image_url),
            'link_url' => $this->link_url,
            'position' => $this->position,
            'active' => $this->active,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
