<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['label', 'description', 'enabled', 'sort_order', 'type', 'pay_url'])]
class PaymentMethod extends Model
{
    public const IDS = ['orange_money', 'moov_money', 'wave', 'livraison'];

    /** Types qu'un admin peut choisir. */
    public const TYPES = ['cash', 'manual', 'link', 'online'];

    /** Paiement en ligne par NG Pay : le client paie sur la page NG Pay, le serveur vérifie. */
    public const TYPE_ONLINE = 'online';

    /** Moyens qui peuvent passer par NG Pay (mobile money). Pas le paiement à la livraison. */
    public const ONLINE_CAPABLE = ['orange_money', 'moov_money', 'wave'];

    public $incrementing = false;
    protected $keyType = 'string';

    protected function casts(): array
    {
        return ['enabled' => 'boolean', 'sort_order' => 'integer'];
    }
}
