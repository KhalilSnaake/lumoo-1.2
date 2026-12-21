<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/**
 * Jour sans aucune livraison (fête, fermeture exceptionnelle).
 * `date` reste une chaîne « AAAA-MM-JJ » (pas de cast) : comparaisons identiques sous PostgreSQL et SQLite.
 */
#[Fillable(['date', 'reason'])]
class DeliveryClosure extends Model
{
}
