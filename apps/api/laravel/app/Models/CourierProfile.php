<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Dossier d'identité d'un livreur (pièces sur disque privé). */
#[Fillable(['guarantor_name', 'guarantor_phone', 'guarantor_address', 'guarantor_consent'])]
#[Hidden(['identity_document_path', 'guarantor_identity_document_path'])]
class CourierProfile extends Model
{
    protected function casts(): array
    {
        return ['guarantor_consent' => 'boolean'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
