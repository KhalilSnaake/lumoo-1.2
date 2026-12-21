<?php

namespace App\Support\Delivery;

use App\Models\DeliveryClosure;
use App\Models\DeliverySlot;
use App\Models\Order;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

/**
 * Créneaux de livraison : ceux qu'on propose au client, et la réservation d'une place.
 *
 * Un créneau proposé = un modèle (jour de semaine + heures) à une date précise. Il est proposé si :
 * la date est dans l'horizon, n'est pas un jour fermé, le modèle est actif, l'heure limite
 * (début − délai de préparation) n'est pas passée, et il reste de la place. La place est comptée
 * sur les commandes non annulées de ce créneau, ce jour-là.
 */
class DeliverySchedule
{
    private const DAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

    private const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

    /**
     * Créneaux des prochains jours (horizon), complets compris (available = false) pour l'affichage.
     *
     * @return list<array<string, mixed>>
     */
    public static function upcoming(?CarbonImmutable $now = null, bool $includeFull = false): array
    {
        $now ??= DeliverySettings::now();
        $days = (int) DeliverySettings::get('slot_horizon_days');
        $from = $now->startOfDay();
        $to = $from->addDays($days);

        $slots = DeliverySlot::where('is_active', true)->orderBy('starts_at')->get()->groupBy('weekday');
        $closed = DeliveryClosure::whereBetween('date', [$from->toDateString(), $to->subDay()->toDateString()])
            ->pluck('reason', 'date');
        $taken = self::takenBetween($from, $to);

        $result = [];
        for ($day = $from; $day < $to; $day = $day->addDay()) {
            if ($closed->has($day->toDateString())) {
                continue;
            }
            foreach ($slots->get($day->isoWeekday(), collect()) as $slot) {
                $occurrence = self::occurrence($slot, $day, $now, $taken);
                if ($occurrence && ($includeFull || $occurrence['open'])) {
                    $result[] = $occurrence;
                }
            }
        }

        return $result;
    }

    /**
     * Vérifie le créneau choisi et le bloque pour cette commande. À appeler DANS la transaction qui
     * crée la commande : le verrou sur le modèle de créneau fait passer les commandes simultanées
     * l'une après l'autre, la capacité n'est jamais dépassée.
     *
     * @return array{slot: DeliverySlot, start: CarbonImmutable, end: CarbonImmutable}
     */
    public static function reserve(int $slotId, string $date, ?CarbonImmutable $now = null, bool $force = false): array
    {
        $now ??= DeliverySettings::now();
        $fail = fn (string $message) => throw ValidationException::withMessages(['delivery_slot_id' => $message]);

        $slot = DeliverySlot::whereKey($slotId)->lockForUpdate()->first();
        $day = CarbonImmutable::createFromFormat('!Y-m-d', $date, DeliverySettings::TIMEZONE);
        if (! $slot || ! $day || $day->toDateString() !== $date || $day->isoWeekday() !== $slot->weekday) {
            $fail("Ce créneau n'existe pas. Choisissez-en un autre.");
        }
        [$start, $end] = self::bounds($slot, $day);

        if (! $force) {
            if (! $slot->is_active || DeliveryClosure::where('date', $date)->exists()) {
                $fail("Ce créneau n'est plus disponible. Choisissez-en un autre.");
            }
            $horizonEnd = $now->startOfDay()->addDays((int) DeliverySettings::get('slot_horizon_days'));
            if ($day < $now->startOfDay() || $day >= $horizonEnd || $now >= self::cutoff($slot, $start)) {
                $fail("Ce créneau n'est plus disponible : l'heure limite pour le commander est passée.");
            }
            if ($slot->capacity !== null && self::countTaken($slot->id, $start) >= $slot->capacity) {
                $fail("Ce créneau vient d'être complet. Choisissez-en un autre.");
            }
        }

        return ['slot' => $slot, 'start' => $start, 'end' => $end];
    }

    /** Créneaux d'une date, pour le planning de la console (places prises / capacité). */
    public static function planning(CarbonImmutable $day): array
    {
        $day = $day->startOfDay();
        $taken = self::takenBetween($day, $day->addDay());
        $now = DeliverySettings::now();

        return DeliverySlot::where('weekday', $day->isoWeekday())->orderBy('starts_at')->get()
            ->map(fn (DeliverySlot $slot) => [
                ...self::occurrence($slot, $day, $now, $taken, ignoreCutoff: true),
                'is_active' => $slot->is_active,
            ])
            ->all();
    }

    /** Libellé court : « Aujourd'hui 14 h – 16 h », « Demain 8 h – 10 h », « Lundi 23 déc. 14 h – 16 h ». */
    public static function label(CarbonImmutable $start, CarbonImmutable $end, ?CarbonImmutable $now = null): string
    {
        $now ??= DeliverySettings::now();
        $start = $start->setTimezone(DeliverySettings::TIMEZONE);
        $end = $end->setTimezone(DeliverySettings::TIMEZONE);
        $today = $now->startOfDay();
        $day = $start->startOfDay();

        $when = match (true) {
            $day->equalTo($today) => "Aujourd'hui",
            $day->equalTo($today->addDay()) => 'Demain',
            default => ucfirst(self::DAYS[$start->isoWeekday() - 1]).' '.$start->day.' '.self::MONTHS[$start->month - 1],
        };

        return $when.' '.self::hour($start).' – '.self::hour($end);
    }

    // ─── Interne ────────────────────────────────────────────────────────────────

    private static function occurrence(DeliverySlot $slot, CarbonImmutable $day, CarbonImmutable $now, Collection $taken, bool $ignoreCutoff = false): ?array
    {
        [$start, $end] = self::bounds($slot, $day);
        $cutoff = self::cutoff($slot, $start);
        if (! $ignoreCutoff && $now >= $cutoff) {
            return null;
        }
        $count = (int) ($taken->get($slot->id.'|'.$start->utc()->format('Y-m-d H:i')) ?? 0);
        $remaining = $slot->capacity === null ? null : max(0, $slot->capacity - $count);

        return [
            'slot_id' => $slot->id,
            'date' => $day->toDateString(),
            'start' => $start->toIso8601String(),
            'end' => $end->toIso8601String(),
            'label' => self::label($start, $end, $now),
            'cutoff' => $cutoff->toIso8601String(),
            'capacity' => $slot->capacity,
            'taken' => $count,
            'remaining' => $remaining,
            'open' => $remaining === null || $remaining > 0,
        ];
    }

    /** @return array{0: CarbonImmutable, 1: CarbonImmutable} */
    private static function bounds(DeliverySlot $slot, CarbonImmutable $day): array
    {
        $day = $day->setTimezone(DeliverySettings::TIMEZONE)->startOfDay();
        [$sh, $sm] = array_map('intval', explode(':', $slot->starts_at));
        [$eh, $em] = array_map('intval', explode(':', $slot->ends_at));

        return [$day->setTime($sh, $sm), $day->setTime($eh, $em)];
    }

    private static function cutoff(DeliverySlot $slot, CarbonImmutable $start): CarbonImmutable
    {
        return $start->subMinutes($slot->lead_minutes ?? (int) DeliverySettings::get('slot_lead_minutes'));
    }

    private static function countTaken(int $slotId, CarbonImmutable $start): int
    {
        return Order::where('delivery_slot_id', $slotId)
            ->where('delivery_slot_start', $start->utc()->format('Y-m-d H:i:s'))
            ->where('status', '!=', Order::STATUS_CANCELLED)
            ->count();
    }

    /** Commandes non annulées par créneau, clé « idCréneau|AAAA-MM-JJ HH:MM » (UTC). */
    private static function takenBetween(CarbonImmutable $from, CarbonImmutable $to): Collection
    {
        return Order::query()
            ->whereNotNull('delivery_slot_id')
            ->where('delivery_slot_start', '>=', $from->utc()->format('Y-m-d H:i:s'))
            ->where('delivery_slot_start', '<', $to->utc()->format('Y-m-d H:i:s'))
            ->where('status', '!=', Order::STATUS_CANCELLED)
            ->get(['delivery_slot_id', 'delivery_slot_start'])
            ->countBy(fn (Order $o) => $o->delivery_slot_id.'|'.$o->delivery_slot_start->utc()->format('Y-m-d H:i'));
    }

    private static function hour(CarbonImmutable $time): string
    {
        return $time->minute === 0 ? $time->hour.' h' : $time->hour.' h '.str_pad((string) $time->minute, 2, '0', STR_PAD_LEFT);
    }
}
