<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Order;
use Illuminate\Http\JsonResponse;

/**
 * Chiffres du tableau de bord, calculés en base sur toutes les commandes
 * (le front n'en charge que les 200 plus récentes).
 * Chiffre d'affaires : toutes les commandes sauf les annulées.
 */
class StatsController extends Controller
{
    public function __invoke(): JsonResponse
    {
        $byStatus = array_fill_keys(Order::STATUSES, 0);
        Order::selectRaw('status, COUNT(*) AS n')->groupBy('status')->pluck('n', 'status')
            ->each(function ($n, $status) use (&$byStatus) {
                $byStatus[$status] = (int) $n;
            });

        $billable = Order::where('status', '!=', Order::STATUS_CANCELLED);
        $today = (clone $billable)->where('created_at', '>=', now()->startOfDay());

        return response()->json(['data' => [
            'total_orders' => array_sum($byStatus),
            'total_revenue' => (int) (clone $billable)->sum('total_price'),
            'pending_orders' => $byStatus[Order::STATUS_PENDING],
            'delivered_orders' => $byStatus[Order::STATUS_DELIVERED],
            'today_orders' => Order::where('created_at', '>=', now()->startOfDay())->count(),
            'today_revenue' => (int) $today->sum('total_price'),
            'by_status' => $byStatus,
        ]]);
    }
}
