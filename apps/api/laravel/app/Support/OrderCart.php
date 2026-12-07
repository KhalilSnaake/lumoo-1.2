<?php

namespace App\Support;

use App\Models\Product;
use Illuminate\Validation\ValidationException;

/**
 * Transforme le panier envoyé par le client ([{product_id, quantity}]) en lignes de commande.
 * Les noms, unités et prix viennent TOUJOURS de la base, jamais de la requête :
 * le client ne peut ni choisir un prix ni commander un produit masqué ou épuisé.
 */
final class OrderCart
{
    public const MAX_LINES = 50;
    public const MAX_QUANTITY = 999;

    /** Règles de validation communes (création par le client, modification par l'admin). */
    public static function rules(string $prefix = 'items', bool $required = true): array
    {
        return [
            $prefix => [$required ? 'required' : 'sometimes', 'array', 'min:1', 'max:'.self::MAX_LINES],
            "$prefix.*.product_id" => ['required', 'integer', 'min:1'],
            "$prefix.*.quantity" => ['required', 'integer', 'min:1', 'max:'.self::MAX_QUANTITY],
        ];
    }

    /**
     * @param  array<int, array{product_id: int, quantity: int}>  $items
     * @return array{lines: array<int, array<string, mixed>>, total: int}
     */
    public static function price(array $items): array
    {
        // Un même produit envoyé deux fois est regroupé en une seule ligne.
        $quantities = [];
        foreach ($items as $item) {
            $id = (int) $item['product_id'];
            $quantities[$id] = ($quantities[$id] ?? 0) + (int) $item['quantity'];
        }

        $products = Product::query()->whereKey(array_keys($quantities))->get()->keyBy('id');

        $lines = [];
        $total = 0;
        foreach ($quantities as $id => $quantity) {
            $product = $products->get($id);
            if (! $product || ! $product->published) {
                throw ValidationException::withMessages([
                    'items' => "Un produit de votre panier n'est plus disponible. Mettez à jour votre panier.",
                ]);
            }
            if (! $product->in_stock) {
                throw ValidationException::withMessages([
                    'items' => "« {$product->name} » est en rupture de stock.",
                ]);
            }
            if ($quantity > self::MAX_QUANTITY) {
                throw ValidationException::withMessages([
                    'items' => "Quantité trop élevée pour « {$product->name} ».",
                ]);
            }

            $price = $product->effectivePrice();
            $total += $price * $quantity;
            $lines[] = [
                'product_id' => $product->id,
                'name' => $product->name,
                'emoji' => '',
                'price' => $price,
                'quantity' => $quantity,
                'unit' => $product->unit,
            ];
        }

        return ['lines' => $lines, 'total' => $total];
    }
}
