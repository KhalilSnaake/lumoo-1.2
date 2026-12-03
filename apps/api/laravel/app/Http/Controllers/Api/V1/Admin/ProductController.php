<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Api\V1\CatalogController;
use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

class ProductController extends Controller
{
    /** Tous les produits, y compris non publiés. */
    public function index(Request $request): AnonymousResourceCollection
    {
        $request->validate(['per_page' => ['nullable', 'integer', 'min:1', 'max:100']]);
        $query = Product::with('category');
        CatalogController::applyFilters($query, $request);

        return ProductResource::collection(
            $query->orderByDesc('created_at')->orderByDesc('id')->paginate($request->integer('per_page', 50)),
        );
    }

    public function store(Request $request): ProductResource
    {
        $product = Product::create($this->validated($request, creating: true));

        return new ProductResource($product->load('category'));
    }

    public function update(Request $request, Product $product): ProductResource
    {
        $product->update($this->validated($request, creating: false, product: $product));

        return new ProductResource($product->load('category'));
    }

    public function destroy(Product $product): Response
    {
        $product->delete();

        return response()->noContent();
    }

    private function validated(Request $request, bool $creating, ?Product $product = null): array
    {
        $required = $creating ? 'required' : 'sometimes';

        $data = $request->validate([
            'name' => [$required, 'string', 'min:2', 'max:150'],
            'description' => ['sometimes', 'nullable', 'string', 'max:5000'],
            'price' => [$required, 'integer', 'min:0', 'max:100000000'],
            'promo_price' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:100000000'],
            'unit' => ['sometimes', 'nullable', 'string', 'max:50'],
            'category_id' => [$required, 'integer', 'exists:categories,id'],
            // http(s) uniquement : pas de lien javascript: ou data: dans une balise <img>.
            'image_url' => ['sometimes', 'nullable', 'string', 'max:500', 'url:http,https'],
            'labels' => ['sometimes', 'nullable', 'string', 'max:255'],
            'stock_quantity' => ['sometimes', 'integer', 'min:0', 'max:1000000'],
            // Couleur ou dégradé CSS : caractères limités (pas d'injection dans l'attribut style).
            'bg_color' => ['sometimes', 'nullable', 'string', 'max:255', 'regex:/^[#a-zA-Z0-9(),.%\s-]*$/'],
            'in_stock' => ['sometimes', 'boolean'],
            'published' => ['sometimes', 'boolean'],
            'is_popular' => ['sometimes', 'boolean'],
        ]);

        // Le prix promo doit être inférieur au prix normal (sinon il serait ignoré au calcul).
        $price = $data['price'] ?? $product?->price;
        if (isset($data['promo_price']) && $price !== null && $data['promo_price'] >= $price) {
            abort(response()->json([
                'message' => 'Le prix promo doit être inférieur au prix normal.',
                'errors' => ['promo_price' => ['Le prix promo doit être inférieur au prix normal.']],
            ], 422));
        }

        foreach (['description', 'unit', 'image_url', 'labels', 'bg_color'] as $field) {
            if (array_key_exists($field, $data) && $data[$field] === null) {
                $data[$field] = '';
            }
        }

        return $data;
    }
}
