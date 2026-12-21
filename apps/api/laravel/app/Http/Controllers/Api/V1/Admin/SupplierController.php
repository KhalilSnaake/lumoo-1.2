<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Supplier;
use App\Models\SupplierProduct;
use App\Support\Sourcing\SourcingPlanner;
use App\Support\Sourcing\SourcingSettings;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Onglet Fournisseurs de la console : fournisseurs, prix d'achat par produit, réglages des
 * suggestions, et achat de chaque commande (suggestions + fournisseur retenu par ligne).
 * Rien de tout cela n'est jamais renvoyé au client ni au livreur.
 */
class SupplierController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['data' => [
            'settings' => SourcingSettings::all(),
            'suppliers' => Supplier::with('district')->withCount('offers')->orderBy('name')->get()
                ->map(fn (Supplier $s) => $this->supplier($s)),
            // Par produit : nombre de fournisseurs et meilleur prix d'achat disponible (fournisseur actif).
            'products' => SupplierProduct::query()
                ->join('suppliers', 'suppliers.id', '=', 'supplier_products.supplier_id')
                ->groupBy('supplier_products.product_id')
                ->selectRaw('supplier_products.product_id, count(*) as offers_count')
                ->selectRaw('min(case when supplier_products.is_available = ? and suppliers.is_active = ? then supplier_products.purchase_price end) as best_price', [true, true])
                ->get()
                ->map(fn ($row) => [
                    'product_id' => (int) $row->product_id,
                    'offers_count' => (int) $row->offers_count,
                    'best_price' => $row->best_price !== null ? (int) $row->best_price : null,
                ]),
        ]]);
    }

    public function updateSettings(Request $request): JsonResponse
    {
        return response()->json(['data' => SourcingSettings::update($request->validate(SourcingSettings::rules()))]);
    }

    // ─── Fournisseurs ────────────────────────────────────────────────────────────

    public function store(Request $request): JsonResponse
    {
        $supplier = Supplier::create($this->clean($request->validate($this->rules('required'))));

        return response()->json(['data' => $this->supplier($supplier->load('district')->loadCount('offers'))], 201);
    }

    public function update(Request $request, Supplier $supplier): JsonResponse
    {
        $supplier->update($this->clean($request->validate($this->rules('sometimes'))));

        return response()->json(['data' => $this->supplier($supplier->load('district')->loadCount('offers'))]);
    }

    public function destroy(Supplier $supplier): Response
    {
        // L'historique des commandes garde le fournisseur : on le désactive plutôt.
        $used = OrderItem::where('supplier_id', $supplier->id)->count();
        if ($used > 0) {
            throw ValidationException::withMessages([
                'supplier' => "Ce fournisseur a servi pour {$used} ligne(s) de commande. Désactivez-le plutôt.",
            ]);
        }
        $supplier->delete();

        return response()->noContent();
    }

    // ─── Prix d'achat ────────────────────────────────────────────────────────────

    /** Produits d'un fournisseur avec leur prix d'achat (et le prix de vente pour la marge). */
    public function offers(Supplier $supplier): JsonResponse
    {
        $offers = $supplier->offers()->with('product')->get()
            ->filter(fn (SupplierProduct $o) => $o->product !== null)
            ->sortBy(fn (SupplierProduct $o) => mb_strtolower($o->product->name))
            ->values();

        return response()->json(['data' => $offers->map(fn (SupplierProduct $o) => $this->offer($o))]);
    }

    /** Fournisseurs d'un produit, du moins cher au plus cher. */
    public function productOffers(Product $product): JsonResponse
    {
        $offers = SupplierProduct::with(['supplier', 'product'])->where('product_id', $product->id)
            ->orderBy('purchase_price')->get();

        return response()->json(['data' => $offers->map(fn (SupplierProduct $o) => $this->offer($o) + [
            'supplier_name' => $o->supplier->name,
            'supplier_active' => $o->supplier->is_active,
        ])]);
    }

    /** Crée ou modifie le prix d'achat d'un produit chez un fournisseur. */
    public function saveOffer(Request $request, Supplier $supplier, Product $product): JsonResponse
    {
        $data = $request->validate([
            'purchase_price' => ['required', 'integer', 'min:0', 'max:100000000'],
            'is_available' => ['sometimes', 'boolean'],
        ], ['purchase_price.required' => "Indiquez le prix d'achat."]);

        $offer = SupplierProduct::updateOrCreate(
            ['supplier_id' => $supplier->id, 'product_id' => $product->id],
            $data,
        );

        return response()->json(['data' => $this->offer($offer->load('product'))]);
    }

    public function updateOffer(Request $request, Supplier $supplier, Product $product): JsonResponse
    {
        $offer = SupplierProduct::where(['supplier_id' => $supplier->id, 'product_id' => $product->id])->firstOrFail();
        $offer->update($request->validate([
            'purchase_price' => ['sometimes', 'integer', 'min:0', 'max:100000000'],
            'is_available' => ['sometimes', 'boolean'],
        ]));

        return response()->json(['data' => $this->offer($offer->load('product'))]);
    }

    public function destroyOffer(Supplier $supplier, Product $product): Response
    {
        SupplierProduct::where(['supplier_id' => $supplier->id, 'product_id' => $product->id])->delete();

        return response()->noContent();
    }

    // ─── Achat d'une commande ────────────────────────────────────────────────────

    /** Suggestions de fournisseurs et fournisseurs déjà retenus, avec les marges. */
    public function sourcing(string $id): JsonResponse
    {
        return response()->json(['data' => SourcingPlanner::forOrder($this->order($id))]);
    }

    /**
     * Retient un fournisseur par ligne (ou aucun avec null). Le prix d'achat est celui du moment,
     * figé dans la ligne : un changement de prix plus tard ne modifie pas cette commande.
     */
    public function saveSourcing(Request $request, string $id): JsonResponse
    {
        $order = $this->order($id);
        $data = $request->validate([
            'lines' => ['required', 'array', 'min:1', 'max:100'],
            'lines.*.item_id' => ['required', 'integer', 'distinct'],
            'lines.*.supplier_id' => ['present', 'nullable', 'integer'],
        ]);

        $items = $order->items->keyBy('id');
        DB::transaction(function () use ($data, $items) {
            foreach ($data['lines'] as $i => $line) {
                $item = $items->get($line['item_id']);
                if (! $item) {
                    throw ValidationException::withMessages(["lines.$i.item_id" => "Cette ligne n'appartient pas à la commande."]);
                }
                if ($line['supplier_id'] === null) {
                    $item->forceFill(['supplier_id' => null, 'purchase_price' => null])->save();

                    continue;
                }
                $offer = SupplierProduct::where('supplier_id', $line['supplier_id'])
                    ->where('product_id', $item->product_id)->first();
                if (! $offer) {
                    throw ValidationException::withMessages([
                        "lines.$i.supplier_id" => "Ce fournisseur n'a pas de prix pour « {$item->name} ».",
                    ]);
                }
                $item->forceFill(['supplier_id' => $offer->supplier_id, 'purchase_price' => $offer->purchase_price])->save();
            }
        });

        return response()->json(['data' => SourcingPlanner::forOrder($order->fresh('items'))]);
    }

    // ─── Aides ───────────────────────────────────────────────────────────────────

    private function order(string $id): Order
    {
        $order = Order::with('items')->find($id);
        abort_if(! $order, 404, 'Commande introuvable.');

        return $order;
    }

    private function rules(string $presence): array
    {
        return [
            'name' => [$presence, 'string', 'max:120'],
            'contact_name' => ['sometimes', 'nullable', 'string', 'max:120'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:30'],
            'address' => ['sometimes', 'nullable', 'string', 'max:500'],
            'delivery_district_id' => ['sometimes', 'nullable', 'integer', Rule::exists('delivery_districts', 'id')],
            'gps_lat' => ['sometimes', 'nullable', 'numeric', 'between:-90,90', 'required_with:gps_lng'],
            'gps_lng' => ['sometimes', 'nullable', 'numeric', 'between:-180,180', 'required_with:gps_lat'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }

    /** Champs texte vides enregistrés comme chaîne vide (colonnes non nulles). */
    private function clean(array $data): array
    {
        foreach (['contact_name', 'phone', 'address'] as $key) {
            if (array_key_exists($key, $data)) {
                $data[$key] = trim((string) $data[$key]);
            }
        }

        return $data;
    }

    private function supplier(Supplier $s): array
    {
        return [
            'id' => $s->id,
            'name' => $s->name,
            'contact_name' => $s->contact_name,
            'phone' => $s->phone,
            'address' => $s->address,
            'delivery_district_id' => $s->delivery_district_id,
            'district' => $s->district?->name,
            'gps_lat' => $s->gps_lat,
            'gps_lng' => $s->gps_lng,
            'notes' => $s->notes,
            'is_active' => $s->is_active,
            'offers_count' => $s->offers_count ?? null,
        ];
    }

    private function offer(SupplierProduct $o): array
    {
        return [
            'supplier_id' => $o->supplier_id,
            'product_id' => $o->product_id,
            'product_name' => $o->product?->name,
            'product_unit' => $o->product?->unit,
            'sale_price' => $o->product?->effectivePrice(),
            'purchase_price' => $o->purchase_price,
            'is_available' => $o->is_available,
            'updated_at' => $o->updated_at?->toIso8601String(),
        ];
    }
}
