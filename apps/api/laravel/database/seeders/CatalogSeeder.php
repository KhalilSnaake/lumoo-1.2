<?php

namespace Database\Seeders;

use App\Models\Ad;
use App\Models\Category;
use App\Models\Product;
use Illuminate\Database\Seeder;

/**
 * Catalogue de démonstration (repris de l'ancien packages/core/src/data/products.ts).
 * Sans photos : les liens Unsplash d'origine étaient morts ou montraient un autre produit.
 * Le site affiche une vignette de repli ; l'admin envoie les vraies photos.
 */
class CatalogSeeder extends Seeder
{
    public function run(): void
    {
        $categories = [
            'alimentaire' => Category::firstOrCreate(['slug' => 'alimentaire'], ['name' => 'Alimentaire']),
            'legumes' => Category::firstOrCreate(['slug' => 'legumes'], ['name' => 'Légumes']),
        ];

        $products = json_decode(file_get_contents(__DIR__.'/data/products.json'), true, flags: JSON_THROW_ON_ERROR);
        foreach ($products as $p) {
            $category = $categories[$p['category']] ?? null;
            unset($p['category']);
            Product::firstOrCreate(['name' => $p['name']], [...$p, 'category_id' => $category?->id]);
        }

        if (Ad::count() === 0) {
            Ad::insert([
                ['title' => 'Promo Riz Premium', 'image_url' => 'https://images.unsplash.com/photo-1586201375761-83865001e31c?q=80&w=1200&h=400&fit=crop', 'position' => 'top', 'active' => true, 'created_at' => now(), 'updated_at' => now()],            ]);
        }
    }
}
