<?php

namespace App\Models;

use App\Support\PersonName;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;

/** Message du formulaire de contact. La réponse et son auteur sont affectés par l'admin. */
#[Fillable(['name', 'email', 'phone', 'subject', 'message'])]
class ContactMessage extends Model
{
    protected $attributes = ['is_read' => false];

    /** Nom normalisé (PersonName). */
    protected function name(): Attribute
    {
        return Attribute::make(set: fn (mixed $value) => PersonName::forStorage($value, $this->getOriginal('name')));
    }

    protected function casts(): array
    {
        return [
            'is_read' => 'boolean',
            'responded_at' => 'datetime',
        ];
    }
}
