<?php

namespace App\Models;

use App\Support\PhoneNumber;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Fournisseur chez qui Lumoo achète à la commande (console seulement). */
#[Fillable(['name', 'contact_name', 'phone', 'address', 'delivery_district_id', 'gps_lat', 'gps_lng', 'notes', 'is_active'])]
class Supplier extends Model
{
    protected function casts(): array
    {
        return [
            'delivery_district_id' => 'integer',
            'gps_lat' => 'float',
            'gps_lng' => 'float',
            'is_active' => 'boolean',
        ];
    }

    /** Numéro enregistré au format international (+223…), comme les autres numéros. */
    protected function phone(): Attribute
    {
        return Attribute::make(set: fn (?string $value) => PhoneNumber::forStorage($value ?? ''));
    }

    public function district(): BelongsTo
    {
        return $this->belongsTo(DeliveryDistrict::class, 'delivery_district_id');
    }

    public function offers(): HasMany
    {
        return $this->hasMany(SupplierProduct::class);
    }
}
