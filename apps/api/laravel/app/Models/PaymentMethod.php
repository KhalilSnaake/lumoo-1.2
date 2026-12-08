<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['label', 'description', 'enabled', 'sort_order', 'type', 'pay_url'])]
class PaymentMethod extends Model
{
    public const IDS = ['orange_money', 'moov_money', 'wave', 'livraison', 'ngpay'];

    /** Types qu'un admin peut choisir. « online » (NG Pay) est réservé au moyen « ngpay ». */
    public const TYPES = ['cash', 'manual', 'link'];
    public const TYPE_ONLINE = 'online';

    public $incrementing = false;
    protected $keyType = 'string';

    protected function casts(): array
    {
        return ['enabled' => 'boolean', 'sort_order' => 'integer'];
    }
}
