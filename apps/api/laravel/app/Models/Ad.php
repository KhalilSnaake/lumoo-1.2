<?php

namespace App\Models;

use App\Support\PublicImage;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['title', 'image_url', 'link_url', 'position', 'active'])]
class Ad extends Model
{
    public const POSITIONS = ['top', 'middle', 'sidebar', 'footer'];

    /** Une image de l'API est toujours enregistrée avec l'adresse canonique (voir PublicImage). */
    protected function imageUrl(): Attribute
    {
        return Attribute::make(set: fn (?string $value) => PublicImage::toStored($value));
    }

    protected function casts(): array
    {
        return ['active' => 'boolean'];
    }
}
