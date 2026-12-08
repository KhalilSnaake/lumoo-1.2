<?php

namespace App\Support;

use App\Models\ContactMessage;
use App\Models\DeviceToken;
use App\Models\Order;
use App\Models\User;
use App\Notifications\AppNotice;

/**
 * Qui est prévenu de quoi. Les préférences de chaque compte sont respectées :
 * - notify_order_updates : le client (suivi de ses commandes) et le livreur (nouvelles missions) ;
 * - notify_admin_ops : les admins (nouvelle commande, nouveau message de contact).
 * Chaque notification part aussi en push sur les téléphones du compte (ExpoPushChannel).
 * Les invités n'ont pas de compte : s'ils ont commandé depuis l'app, le téléphone qui a
 * passé la commande reçoit les changements de statut en push.
 */
final class Notifier
{
    public const STATUS_LABELS = [
        Order::STATUS_PENDING => 'en attente',
        Order::STATUS_CONFIRMED => 'confirmée',
        Order::STATUS_PREPARING => 'en préparation',
        Order::STATUS_DELIVERING => 'en cours de livraison',
        Order::STATUS_DELIVERED => 'livrée',
        Order::STATUS_CANCELLED => 'annulée',
    ];

    public static function orderCreated(Order $order): void
    {
        self::admins()->each(fn (User $admin) => $admin->notify(new AppNotice(
            'new_order',
            'Nouvelle commande',
            "{$order->customer_name} — ".number_format($order->total_price, 0, ',', ' ').' F ('.$order->city.')',
            $order->id,
        )));
    }

    /** Paiement en ligne confirmé par NG Pay : les admins le voient tout de suite. */
    public static function orderPaid(Order $order): void
    {
        $via = $order->paid_via ? ' ('.str_replace('_', ' ', $order->paid_via).')' : '';
        self::admins()->each(fn (User $admin) => $admin->notify(new AppNotice(
            'general',
            'Paiement reçu',
            "Commande {$order->id} payée en ligne : ".number_format($order->total_price, 0, ',', ' ')." F{$via}.",
            $order->id,
        )));
    }

    public static function orderStatusChanged(Order $order): void
    {
        $title = 'Suivi de votre commande';
        $message = "Votre commande {$order->id} est ".(self::STATUS_LABELS[$order->status] ?? $order->status).'.';

        $client = $order->user;
        if ($client) {
            if ($client->notify_order_updates) {
                $client->notify(new AppNotice('status_change', $title, $message, $order->id));
            }

            return;
        }

        // Commande d'invité passée depuis l'app : push seulement, au téléphone qui l'a passée.
        // Le message ne contient que le numéro et le statut, jamais d'adresse ni de code.
        if ($order->device_id) {
            ExpoPush::queue(
                DeviceToken::where('device_id', $order->device_id)->pluck('token'),
                $title,
                $message,
                ['type' => 'status_change', 'orderId' => $order->id],
            );
        }
    }

    public static function orderAssigned(Order $order): void
    {
        $courier = $order->livreur;
        if ($courier && $courier->notify_order_updates) {
            $courier->notify(new AppNotice(
                'assignment',
                'Nouvelle livraison',
                "Commande {$order->id} à livrer : {$order->address}, {$order->city}.",
                $order->id,
            ));
        }
    }

    public static function contactReceived(ContactMessage $message): void
    {
        self::admins()->each(fn (User $admin) => $admin->notify(new AppNotice(
            'new_message',
            'Nouveau message',
            "{$message->name} : ".($message->subject ?: mb_strimwidth($message->message, 0, 80, '…')),
        )));
    }

    /** Admins actifs ayant gardé les notifications d'exploitation. */
    private static function admins()
    {
        return User::where('role', User::ROLE_ADMIN)
            ->where('blocked', false)
            ->where('notify_admin_ops', true)
            ->get();
    }
}
