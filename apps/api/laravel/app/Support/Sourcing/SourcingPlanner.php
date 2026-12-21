<?php

namespace App\Support\Sourcing;

use App\Models\DeliveryDistrict;
use App\Models\Order;
use App\Models\Supplier;
use App\Models\SupplierProduct;

/**
 * Suggestions d'achat pour une commande : chez quels fournisseurs acheter chaque article.
 *
 * Coût d'un plan = prix d'achat des articles
 *                + coût d'un arrêt × nombre de fournisseurs
 *                + coût du km × distance (fournisseur → adresse du client, additionnée).
 * Trois plans sont proposés : le meilleur équilibre (coût total le plus bas), le moins cher
 * (achats seuls) et le plus simple (le moins de fournisseurs). Les combinaisons de fournisseurs
 * sont toutes essayées (au plus MAX_CANDIDATES fournisseurs gardés, les plus utiles).
 *
 * Distance : à vol d'oiseau × 1,3 quand le fournisseur et la commande ont une position GPS ;
 * sinon une estimation (même quartier, même commune, ailleurs).
 */
class SourcingPlanner
{
    private const MAX_CANDIDATES = 12;

    private const ROAD_FACTOR = 1.3;

    private const KM_SAME_DISTRICT = 1.0;

    private const KM_SAME_COMMUNE = 4.0;

    private const KM_ELSEWHERE = 8.0;

    /** @return array<string, mixed> */
    public static function forOrder(Order $order): array
    {
        $order->loadMissing('items');
        $settings = SourcingSettings::all();
        $items = $order->items->values();

        $productIds = $items->pluck('product_id')->filter()->unique()->values();
        $offers = SupplierProduct::with('supplier.district')
            ->whereIn('product_id', $productIds)
            ->get()
            ->filter(fn (SupplierProduct $o) => $o->supplier !== null);

        // Où livrer : GPS de la commande, quartier et commune.
        $orderDistrict = $order->delivery_district
            ? DeliveryDistrict::where('name', $order->delivery_district)->first()
            : null;
        $target = [
            'lat' => $order->gps_lat !== null ? (float) $order->gps_lat : null,
            'lng' => $order->gps_lng !== null ? (float) $order->gps_lng : null,
            'district_id' => $orderDistrict?->id,
            'commune' => $orderDistrict?->commune ?? '',
        ];

        // Fournisseurs concernés (y compris inactifs déjà choisis, pour l'affichage).
        $suppliers = [];
        foreach ($offers->pluck('supplier')->unique('id') as $s) {
            $suppliers[$s->id] = self::supplierInfo($s, $target);
        }
        foreach ($items->pluck('supplier_id')->filter()->unique() as $id) {
            if (! isset($suppliers[$id]) && ($s = Supplier::with('district')->find($id))) {
                $suppliers[$id] = self::supplierInfo($s, $target);
            }
        }

        // Offres utilisables pour la suggestion : fournisseur actif, produit disponible.
        $usable = []; // item_id => [supplier_id => prix unitaire]
        $lines = [];
        foreach ($items as $item) {
            $itemOffers = $offers->where('product_id', $item->product_id)->sortBy('purchase_price');
            $lines[] = [
                'item_id' => $item->id,
                'product_id' => $item->product_id,
                'name' => $item->name,
                'unit' => $item->unit,
                'quantity' => $item->quantity,
                'price' => $item->price,
                'supplier_id' => $item->supplier_id,
                'purchase_price' => $item->purchase_price,
                'offers' => $itemOffers->map(fn (SupplierProduct $o) => [
                    'supplier_id' => $o->supplier_id,
                    'purchase_price' => $o->purchase_price,
                    'is_available' => $o->is_available && $o->supplier->is_active,
                ])->values()->all(),
            ];
            foreach ($itemOffers as $o) {
                if ($o->is_available && $o->supplier->is_active) {
                    $usable[$item->id][$o->supplier_id] = $o->purchase_price;
                }
            }
        }

        $quantities = $items->pluck('quantity', 'id')->all();
        $itemFigures = $items->mapWithKeys(fn ($i) => [$i->id => [
            'price' => $i->price,
            'quantity' => $i->quantity,
            'supplier_id' => $i->supplier_id,
            'purchase_price' => $i->purchase_price,
        ]])->all();
        $missing = $items->pluck('id')->reject(fn ($id) => isset($usable[$id]))->values()->all();
        $plans = self::plans($usable, $quantities, $suppliers, $settings);

        $context = [
            'sale_total' => (int) $order->total_price,
            'delivery_fee' => (int) $order->delivery_fee,
        ];

        return [
            'settings' => $settings,
            'suppliers' => array_values($suppliers),
            'lines' => $lines,
            'missing' => $missing,
            'plans' => array_map(fn ($p) => self::summarize($p, $usable, $itemFigures, $suppliers, $settings, $context), $plans),
            'current' => self::current($itemFigures, $suppliers, $settings, $context),
            'sale_total' => $context['sale_total'],
            'delivery_fee' => $context['delivery_fee'],
        ];
    }

    /** @return array<string, mixed> */
    private static function supplierInfo(Supplier $s, array $target): array
    {
        [$km, $source] = self::distance($s, $target);

        return [
            'id' => $s->id,
            'name' => $s->name,
            'contact_name' => $s->contact_name,
            'phone' => $s->phone,
            'address' => $s->address,
            'district' => $s->district?->name,
            'is_active' => $s->is_active,
            'distance_km' => round($km, 1),
            'distance_source' => $source,
        ];
    }

    /** @return array{0: float, 1: string} km et origine du calcul (gps, quartier, commune, estimation) */
    private static function distance(Supplier $s, array $target): array
    {
        if ($s->gps_lat !== null && $s->gps_lng !== null && $target['lat'] !== null && $target['lng'] !== null) {
            return [self::haversine($s->gps_lat, $s->gps_lng, $target['lat'], $target['lng']) * self::ROAD_FACTOR, 'gps'];
        }
        if ($s->delivery_district_id !== null && $s->delivery_district_id === $target['district_id']) {
            return [self::KM_SAME_DISTRICT, 'quartier'];
        }
        if ($target['commune'] !== '' && $s->district?->commune === $target['commune']) {
            return [self::KM_SAME_COMMUNE, 'commune'];
        }

        return [self::KM_ELSEWHERE, 'estimation'];
    }

    private static function haversine(float $lat1, float $lng1, float $lat2, float $lng2): float
    {
        $r = 6371.0;
        $dLat = deg2rad($lat2 - $lat1);
        $dLng = deg2rad($lng2 - $lng1);
        $a = sin($dLat / 2) ** 2 + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLng / 2) ** 2;

        return 2 * $r * asin(min(1.0, sqrt($a)));
    }

    /**
     * Essaie les combinaisons de fournisseurs ; dans une combinaison, chaque article va chez le
     * moins cher (à prix égal, le plus proche).
     *
     * @param  array<int, array<int, int>>  $usable  item_id => [supplier_id => prix unitaire]
     * @return list<array{key: string, assign: array<int, int>}>
     */
    private static function plans(array $usable, array $quantities, array $suppliers, array $settings): array
    {
        if ($usable === []) {
            return [];
        }

        $candidates = self::candidates($usable, $quantities, $suppliers);
        $n = count($candidates);
        $best = ['balanced' => null, 'cheapest' => null, 'simplest' => null];

        for ($mask = 1; $mask < (1 << $n); $mask++) {
            $set = [];
            for ($i = 0; $i < $n; $i++) {
                if ($mask & (1 << $i)) {
                    $set[] = $candidates[$i];
                }
            }

            $assign = [];
            $purchase = 0;
            foreach ($usable as $itemId => $prices) {
                $choice = null;
                foreach ($set as $sid) {
                    if (! isset($prices[$sid])) {
                        continue;
                    }
                    if ($choice === null || $prices[$sid] < $prices[$choice]
                        || ($prices[$sid] === $prices[$choice] && $suppliers[$sid]['distance_km'] < $suppliers[$choice]['distance_km'])) {
                        $choice = $sid;
                    }
                }
                if ($choice === null) {
                    continue 2; // la combinaison ne couvre pas tous les articles trouvables
                }
                $assign[$itemId] = $choice;
                $purchase += $prices[$choice] * $quantities[$itemId];
            }

            $used = array_values(array_unique($assign));
            if (count($used) !== count($set)) {
                continue; // un fournisseur inutile : déjà couvert par une combinaison plus petite
            }

            $km = array_sum(array_map(fn ($sid) => $suppliers[$sid]['distance_km'], $used));
            $total = $purchase + count($used) * $settings['stop_cost'] + (int) round($km * $settings['km_cost']);
            $candidate = ['assign' => $assign, 'purchase' => $purchase, 'stops' => count($used), 'total' => $total];

            if ($best['balanced'] === null || $total < $best['balanced']['total']) {
                $best['balanced'] = $candidate;
            }
            if ($best['cheapest'] === null || $purchase < $best['cheapest']['purchase']
                || ($purchase === $best['cheapest']['purchase'] && $total < $best['cheapest']['total'])) {
                $best['cheapest'] = $candidate;
            }
            if ($best['simplest'] === null || $candidate['stops'] < $best['simplest']['stops']
                || ($candidate['stops'] === $best['simplest']['stops'] && $total < $best['simplest']['total'])) {
                $best['simplest'] = $candidate;
            }
        }

        // Plans identiques regroupés (un seul plan peut être à la fois le meilleur et le moins cher).
        $plans = [];
        foreach ($best as $key => $p) {
            if ($p === null) {
                continue;
            }
            ksort($p['assign']);
            $sig = json_encode($p['assign']);
            if (isset($plans[$sig])) {
                $plans[$sig]['tags'][] = $key;
            } else {
                $plans[$sig] = ['key' => $key, 'tags' => [$key], 'assign' => $p['assign']];
            }
        }

        return array_values($plans);
    }

    /**
     * Fournisseurs gardés pour la recherche : pour chaque article, les 3 moins chers et les 2 plus
     * proches ; puis ceux qui couvrent le plus d'articles, jusqu'à MAX_CANDIDATES.
     *
     * @return list<int>
     */
    private static function candidates(array $usable, array $quantities, array $suppliers): array
    {
        $all = [];
        foreach ($usable as $prices) {
            foreach (array_keys($prices) as $sid) {
                $all[$sid] = true;
            }
        }
        if (count($all) <= self::MAX_CANDIDATES) {
            return array_keys($all);
        }

        $keep = [];
        foreach ($usable as $prices) {
            asort($prices);
            foreach (array_slice(array_keys($prices), 0, 3) as $sid) {
                $keep[$sid] = true;
            }
            $byDistance = array_keys($prices);
            usort($byDistance, fn ($a, $b) => $suppliers[$a]['distance_km'] <=> $suppliers[$b]['distance_km']);
            foreach (array_slice($byDistance, 0, 2) as $sid) {
                $keep[$sid] = true;
            }
        }

        $coverage = [];
        foreach (array_keys($keep) as $sid) {
            $coverage[$sid] = count(array_filter($usable, fn ($prices) => isset($prices[$sid])));
        }
        arsort($coverage);

        return array_slice(array_keys($coverage), 0, self::MAX_CANDIDATES);
    }

    /** @return array<string, mixed> */
    private static function summarize(array $plan, array $usable, array $items, array $suppliers, array $settings, array $context): array
    {
        $groups = [];
        $assignments = [];
        foreach ($plan['assign'] as $itemId => $sid) {
            $groups[$sid][] = $itemId;
            $assignments[] = ['item_id' => $itemId, 'supplier_id' => $sid, 'purchase_price' => $usable[$itemId][$sid]];
        }

        return [
            'key' => $plan['key'],
            'tags' => $plan['tags'],
            'assignments' => $assignments,
            'groups' => array_map(fn ($sid) => ['supplier_id' => $sid, 'item_ids' => $groups[$sid]], array_keys($groups)),
        ] + self::figures($assignments, $items, $suppliers, $settings, $context);
    }

    /** Fournisseurs déjà retenus sur la commande (prix d'achat figés). */
    private static function current(array $items, array $suppliers, array $settings, array $context): array
    {
        $assignments = [];
        foreach ($items as $id => $item) {
            if ($item['supplier_id'] !== null && $item['purchase_price'] !== null) {
                $assignments[] = ['item_id' => $id, 'supplier_id' => $item['supplier_id'], 'purchase_price' => $item['purchase_price']];
            }
        }

        return ['assigned_count' => count($assignments)] + self::figures($assignments, $items, $suppliers, $settings, $context);
    }

    /**
     * Chiffres d'un ensemble de lignes : achats, course estimée, marges.
     * La marge ne compte que les articles qui ont un fournisseur (vente − achat).
     *
     * @param  list<array{item_id: int, supplier_id: int, purchase_price: int}>  $assignments
     * @param  array<int, array{price: int, quantity: int}>  $items
     */
    private static function figures(array $assignments, array $items, array $suppliers, array $settings, array $context): array
    {
        $purchase = 0;
        $sale = 0;
        foreach ($assignments as $a) {
            $qty = $items[$a['item_id']]['quantity'];
            $purchase += $a['purchase_price'] * $qty;
            $sale += $items[$a['item_id']]['price'] * $qty;
        }
        $used = array_values(array_unique(array_column($assignments, 'supplier_id')));
        $km = array_sum(array_map(fn ($sid) => $suppliers[$sid]['distance_km'] ?? 0, $used));
        $route = count($used) * $settings['stop_cost'] + (int) round($km * $settings['km_cost']);
        $complete = count($assignments) === count($items) && $items !== [];
        $margin = $sale - $purchase;

        return [
            'complete' => $complete,
            'purchase_total' => $purchase,
            'covered_sale_total' => $sale,
            'stops' => count($used),
            'distance_km' => round($km, 1),
            'route_cost' => $route,
            'margin' => $margin,
            'margin_rate' => $sale > 0 ? round($margin / $sale * 100, 1) : null,
            // Ce qui reste à Lumoo : marge des articles + frais de livraison payés − course estimée.
            'net_margin' => $margin + $context['delivery_fee'] - $route,
        ];
    }
}
