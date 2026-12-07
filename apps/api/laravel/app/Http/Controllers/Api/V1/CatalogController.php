<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\AdResource;
use App\Http\Resources\CategoryResource;
use App\Http\Resources\PaymentMethodResource;
use App\Http\Resources\ProductResource;
use App\Models\Ad;
use App\Models\Category;
use App\Models\PaymentMethod;
use App\Models\Product;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/** Catalogue public : lisible sans compte (invités compris). */
class CatalogController extends Controller
{
    public function products(Request $request): AnonymousResourceCollection
    {
        $request->validate([
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
            'category_id' => ['nullable', 'integer'],
            'search' => ['nullable', 'string', 'max:100'],
            'popular_first' => ['nullable', 'boolean'],
        ]);

        $query = Product::published()->with('category');
        self::applyFilters($query, $request);

        if ($request->boolean('popular_first')) {
            $query->orderByDesc('is_popular');
        }
        // Tri déterministe (date puis id) : pagination stable, ni doublon ni oubli entre pages.
        $query->orderByDesc('created_at')->orderByDesc('id');

        return ProductResource::collection($query->paginate($request->integer('per_page', 20)));
    }

    public function product(int $id): ProductResource
    {
        return new ProductResource(Product::published()->with('category')->findOrFail($id));
    }

    public function categories(): AnonymousResourceCollection
    {
        return CategoryResource::collection(Category::orderBy('name')->get());
    }

    public function ads(): AnonymousResourceCollection
    {
        return AdResource::collection(Ad::where('active', true)->latest()->get());
    }

    public function paymentMethods(): AnonymousResourceCollection
    {
        return PaymentMethodResource::collection(PaymentMethod::orderBy('sort_order')->get());
    }

    /** Filtres communs au catalogue public et à l'admin. */
    public static function applyFilters(Builder $query, Request $request): void
    {
        if ($request->filled('category_id')) {
            $query->where('category_id', $request->integer('category_id'));
        }

        $search = trim((string) $request->input('search', ''));
        if ($search !== '') {
            // Requête paramétrée (aucune injection possible) ; caractères spéciaux de LIKE neutralisés.
            $like = '%'.str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], mb_strtolower($search)).'%';
            $query->where(fn (Builder $q) => $q
                ->whereRaw('LOWER(name) LIKE ?', [$like])
                ->orWhereRaw('LOWER(description) LIKE ?', [$like]));
        }
    }
}
