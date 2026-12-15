<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Bilan d'une période pour le tableau de bord (lecture seule), calculé en base sur toutes les
 * commandes créées entre `from` et `to` inclus. Chiffre d'affaires : hors commandes annulées.
 * `previous` : mêmes chiffres sur la période précédente de même durée, pour l'évolution.
 */
class ReportController extends Controller
{
    private const MAX_DAYS = 366;

    public function __invoke(Request $request): JsonResponse
    {
        $data = $request->validate([
            'from' => ['required', 'date_format:Y-m-d'],
            'to' => ['required', 'date_format:Y-m-d', 'after_or_equal:from'],
        ]);

        $from = Carbon::createFromFormat('!Y-m-d', $data['from']);
        $end = Carbon::createFromFormat('!Y-m-d', $data['to'])->addDay(); // borne exclue
        $days = (int) $from->diffInDays($end);
        if ($days > self::MAX_DAYS) {
            throw ValidationException::withMessages(['to' => 'La période ne peut pas dépasser un an.']);
        }

        return response()->json(['data' => [
            'from' => $data['from'],
            'to' => $data['to'],
            'totals' => $this->totals($from, $end),
            'previous' => $this->totals($from->copy()->subDays($days), $from),
            'by_status' => $this->byStatus($from, $end),
            'by_day' => $this->byDay($from, $end),
            'top_products' => $this->topProducts($from, $end),
            'couriers' => $this->couriers($from, $end),
            'by_payment_method' => $this->billable($from, $end)
                ->selectRaw('payment_method, COUNT(*) AS orders, SUM(total_price) AS revenue')
                ->groupBy('payment_method')->orderByDesc('orders')->toBase()->get()
                ->map(fn ($r) => [
                    'payment_method' => $r->payment_method,
                    'orders' => (int) $r->orders,
                    'revenue' => (int) $r->revenue,
                ]),
            // À traiter maintenant, quelle que soit la période choisie.
            'waiting' => [
                'to_confirm' => Order::where('status', Order::STATUS_PENDING)->count(),
                'without_courier' => Order::whereNull('livreur_id')
                    ->whereIn('status', [Order::STATUS_CONFIRMED, Order::STATUS_PREPARING])->count(),
            ],
        ]]);
    }

    private function period(Carbon $from, Carbon $end): Builder
    {
        return Order::where('orders.created_at', '>=', $from)->where('orders.created_at', '<', $end);
    }

    private function billable(Carbon $from, Carbon $end): Builder
    {
        return $this->period($from, $end)->where('orders.status', '!=', Order::STATUS_CANCELLED);
    }

    /** @return array<string, int> */
    private function totals(Carbon $from, Carbon $end): array
    {
        $billable = $this->billable($from, $end)->count();
        $revenue = (int) $this->billable($from, $end)->sum('total_price');
        $orders = $this->period($from, $end)->count();

        return [
            'orders' => $orders,
            'revenue' => $revenue,
            'delivered' => $this->period($from, $end)->where('status', Order::STATUS_DELIVERED)->count(),
            'cancelled' => $orders - $billable,
            'average_basket' => $billable > 0 ? (int) round($revenue / $billable) : 0,
            'new_clients' => User::where('role', User::ROLE_CLIENT)
                ->where('created_at', '>=', $from)->where('created_at', '<', $end)->count(),
        ];
    }

    /** @return array<string, int> */
    private function byStatus(Carbon $from, Carbon $end): array
    {
        $counts = $this->period($from, $end)->selectRaw('status, COUNT(*) AS n')
            ->groupBy('status')->toBase()->pluck('n', 'status');

        return collect(Order::STATUSES)->mapWithKeys(fn ($s) => [$s => (int) ($counts[$s] ?? 0)])->all();
    }

    /** Un point par jour, y compris les jours sans commande. */
    private function byDay(Carbon $from, Carbon $end): array
    {
        $rows = $this->billable($from, $end)
            ->selectRaw('DATE(created_at) AS day, COUNT(*) AS orders, SUM(total_price) AS revenue')
            ->groupByRaw('DATE(created_at)')->toBase()->get()->keyBy(fn ($r) => substr((string) $r->day, 0, 10));

        $points = [];
        for ($day = $from->copy(); $day < $end; $day->addDay()) {
            $row = $rows->get($day->toDateString());
            $points[] = [
                'date' => $day->toDateString(),
                'orders' => (int) ($row->orders ?? 0),
                'revenue' => (int) ($row->revenue ?? 0),
            ];
        }

        return $points;
    }

    /** Les 8 articles qui rapportent le plus (nom figé au moment de la commande). */
    private function topProducts(Carbon $from, Carbon $end): array
    {
        return $this->billable($from, $end)
            ->join('order_items', 'order_items.order_id', '=', 'orders.id')
            ->selectRaw('order_items.product_id, MAX(order_items.name) AS name, SUM(order_items.quantity) AS quantity, SUM(order_items.quantity * order_items.price) AS revenue')
            ->groupBy('order_items.product_id')
            ->orderByDesc(DB::raw('SUM(order_items.quantity * order_items.price)'))
            ->limit(8)->toBase()->get()
            ->map(fn ($r) => [
                'product_id' => $r->product_id === null ? null : (int) $r->product_id,
                'name' => $r->name,
                'quantity' => (int) $r->quantity,
                'revenue' => (int) $r->revenue,
            ])->all();
    }

    /** Livraisons terminées et en cours par livreur, pour les commandes de la période. */
    private function couriers(Carbon $from, Carbon $end): array
    {
        return $this->billable($from, $end)
            ->join('users', 'users.id', '=', 'orders.livreur_id')
            ->selectRaw('users.id, users.name, SUM(CASE WHEN orders.status = ? THEN 1 ELSE 0 END) AS delivered, COUNT(*) AS assigned', [Order::STATUS_DELIVERED])
            ->groupBy('users.id', 'users.name')
            ->orderByDesc('delivered')->orderByDesc('assigned')
            ->limit(8)->toBase()->get()
            ->map(fn ($r) => [
                'id' => (string) $r->id,
                'name' => $r->name,
                'delivered' => (int) $r->delivered,
                'assigned' => (int) $r->assigned,
            ])->all();
    }
}
