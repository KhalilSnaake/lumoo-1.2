<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\DeliveryClosure;
use App\Models\DeliveryDistrict;
use App\Models\DeliverySlot;
use App\Models\DeliveryZone;
use App\Support\Delivery\DeliverySchedule;
use App\Support\Delivery\DeliverySettings;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Onglet Livraison de la console : réglages, zones, quartiers, créneaux, jours fermés, planning.
 * Chaque modification renvoie l'objet modifié ; GET /admin/delivery renvoie tout d'un coup.
 */
class DeliveryController extends Controller
{
    private const TIME = 'regex:/^([01]\d|2[0-3]):[0-5]\d$/';

    public function index(): JsonResponse
    {
        $today = DeliverySettings::now()->toDateString();

        return response()->json(['data' => [
            'settings' => DeliverySettings::all(),
            'zones' => DeliveryZone::withCount('districts')->orderBy('sort_order')->orderBy('id')->get()->map(fn ($z) => $this->zone($z)),
            'districts' => DeliveryDistrict::orderBy('commune')->orderBy('name')->get()->map(fn ($d) => $this->district($d)),
            'slots' => DeliverySlot::orderBy('weekday')->orderBy('starts_at')->get()->map(fn ($s) => $this->slot($s)),
            'closures' => DeliveryClosure::where('date', '>=', $today)->orderBy('date')->get()->map(fn ($c) => $this->closure($c)),
        ]]);
    }

    // ─── Réglages ────────────────────────────────────────────────────────────────

    public function updateSettings(Request $request): JsonResponse
    {
        $data = $request->validate(DeliverySettings::rules(), [
            'launch_offer_ends_on.date_format' => 'Date au format AAAA-MM-JJ.',
        ]);

        return response()->json(['data' => DeliverySettings::update($data)]);
    }

    // ─── Zones ───────────────────────────────────────────────────────────────────

    public function storeZone(Request $request): JsonResponse
    {
        $zone = DeliveryZone::create($request->validate($this->zoneRules('required')));

        return response()->json(['data' => $this->zone($zone->loadCount('districts'))], 201);
    }

    public function updateZone(Request $request, DeliveryZone $zone): JsonResponse
    {
        $zone->update($request->validate($this->zoneRules('sometimes')));

        return response()->json(['data' => $this->zone($zone->loadCount('districts'))]);
    }

    public function destroyZone(DeliveryZone $zone): Response
    {
        $count = $zone->districts()->count();
        if ($count > 0) {
            throw ValidationException::withMessages([
                'zone' => "Cette zone contient {$count} quartier(s). Rattachez-les d'abord à une autre zone.",
            ]);
        }
        $zone->delete();

        return response()->noContent();
    }

    // ─── Quartiers ───────────────────────────────────────────────────────────────

    public function storeDistrict(Request $request): JsonResponse
    {
        $district = DeliveryDistrict::create($this->withCommune($request->validate($this->districtRules('required'))));

        return response()->json(['data' => $this->district($district)], 201);
    }

    public function updateDistrict(Request $request, DeliveryDistrict $district): JsonResponse
    {
        $district->update($this->withCommune($request->validate($this->districtRules('sometimes', $district->id))));

        return response()->json(['data' => $this->district($district)]);
    }

    /** Rattache plusieurs quartiers à une zone d'un coup (null : les détache). */
    public function assignDistricts(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ids' => ['required', 'array', 'min:1', 'max:500'],
            'ids.*' => ['integer', 'distinct', Rule::exists('delivery_districts', 'id')],
            'delivery_zone_id' => ['present', 'nullable', 'integer', Rule::exists('delivery_zones', 'id')],
        ]);
        DeliveryDistrict::whereIn('id', $data['ids'])->update([
            'delivery_zone_id' => $data['delivery_zone_id'],
            'updated_at' => now(),
        ]);

        return response()->json([
            'data' => DeliveryDistrict::whereIn('id', $data['ids'])->orderBy('commune')->orderBy('name')->get()
                ->map(fn ($d) => $this->district($d)),
        ]);
    }

    public function destroyDistrict(DeliveryDistrict $district): Response
    {
        // Les commandes gardent le nom du quartier (copie figée) ; les adresses perdent juste le lien.
        $district->delete();

        return response()->noContent();
    }

    // ─── Créneaux ────────────────────────────────────────────────────────────────

    /** Crée le même créneau sur un ou plusieurs jours de la semaine (`weekdays`: [1..7]). */
    public function storeSlot(Request $request): JsonResponse
    {
        $data = $request->validate([
            ...$this->slotRules('required'),
            'weekdays' => ['required', 'array', 'min:1', 'max:7'],
            'weekdays.*' => ['integer', 'distinct', 'between:1,7'],
        ], $this->slotMessages());
        $this->assertTimes($data['starts_at'], $data['ends_at']);

        $slots = DB::transaction(fn () => collect($data['weekdays'])->sort()->values()->map(
            fn (int $weekday) => DeliverySlot::create([
                ...collect($data)->except('weekdays')->all(),
                'weekday' => $weekday,
            ]),
        ));

        return response()->json(['data' => $slots->map(fn ($s) => $this->slot($s))], 201);
    }

    public function updateSlot(Request $request, DeliverySlot $slot): JsonResponse
    {
        $data = $request->validate([
            ...$this->slotRules('sometimes'),
            'weekday' => ['sometimes', 'integer', 'between:1,7'],
        ], $this->slotMessages());
        $this->assertTimes($data['starts_at'] ?? $slot->starts_at, $data['ends_at'] ?? $slot->ends_at);
        $slot->update($data);

        return response()->json(['data' => $this->slot($slot)]);
    }

    /** Les commandes déjà prises gardent leurs heures (copie figée). Pour suspendre : is_active = false. */
    public function destroySlot(DeliverySlot $slot): Response
    {
        $slot->delete();

        return response()->noContent();
    }

    // ─── Jours fermés ────────────────────────────────────────────────────────────

    public function storeClosure(Request $request): JsonResponse
    {
        $data = $request->validate([
            'date' => ['required', 'date_format:Y-m-d', Rule::unique('delivery_closures', 'date')],
            'reason' => ['nullable', 'string', 'max:120'],
        ], [
            'date.unique' => 'Ce jour est déjà fermé.',
            'date.date_format' => 'Date au format AAAA-MM-JJ.',
        ]);
        $closure = DeliveryClosure::create(['date' => $data['date'], 'reason' => $data['reason'] ?? '']);

        return response()->json(['data' => $this->closure($closure)], 201);
    }

    public function destroyClosure(DeliveryClosure $closure): Response
    {
        $closure->delete();

        return response()->noContent();
    }

    // ─── Planning ────────────────────────────────────────────────────────────────

    /** Créneaux d'un jour avec places prises / capacité (sans date : aujourd'hui). */
    public function planning(Request $request): JsonResponse
    {
        $request->validate(['date' => ['nullable', 'date_format:Y-m-d']]);
        $day = $request->filled('date')
            ? CarbonImmutable::createFromFormat('!Y-m-d', (string) $request->string('date'), DeliverySettings::TIMEZONE)
            : DeliverySettings::now()->startOfDay();

        return response()->json(['data' => [
            'date' => $day->toDateString(),
            'closed' => DeliveryClosure::where('date', $day->toDateString())->value('reason'),
            'slots' => DeliverySchedule::planning($day),
        ]]);
    }

    // ─── Interne ─────────────────────────────────────────────────────────────────

    private function zoneRules(string $req): array
    {
        return [
            'name' => [$req, 'string', 'min:2', 'max:60'],
            'fee' => [$req, 'integer', 'min:0', 'max:1000000'],
            'free_from' => ['sometimes', 'nullable', 'integer', 'min:0', 'max:100000000'],
            'is_active' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0', 'max:1000'],
        ];
    }

    private function districtRules(string $req, ?int $ignoreId = null): array
    {
        return [
            'name' => [$req, 'string', 'min:2', 'max:100', Rule::unique('delivery_districts', 'name')->ignore($ignoreId)],
            'commune' => ['sometimes', 'nullable', 'string', 'max:40'],
            'delivery_zone_id' => ['sometimes', 'nullable', 'integer', Rule::exists('delivery_zones', 'id')],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }

    /** `commune` vide envoyée à null : la colonne n'accepte pas null. */
    private function withCommune(array $data): array
    {
        if (array_key_exists('commune', $data)) {
            $data['commune'] = trim((string) $data['commune']);
        }

        return $data;
    }

    private function slotRules(string $req): array
    {
        return [
            'starts_at' => [$req, 'string', self::TIME],
            'ends_at' => [$req, 'string', self::TIME],
            'capacity' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:10000'],
            'lead_minutes' => ['sometimes', 'nullable', 'integer', 'min:0', 'max:2880'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }

    private function slotMessages(): array
    {
        return [
            'starts_at.regex' => 'Heure au format HH:MM (ex. 14:00).',
            'ends_at.regex' => 'Heure au format HH:MM (ex. 16:00).',
        ];
    }

    private function assertTimes(string $start, string $end): void
    {
        if ($end <= $start) {
            throw ValidationException::withMessages(['ends_at' => "L'heure de fin doit être après l'heure de début."]);
        }
    }

    private function zone(DeliveryZone $z): array
    {
        return [
            'id' => $z->id,
            'name' => $z->name,
            'fee' => $z->fee,
            'free_from' => $z->free_from,
            'is_active' => $z->is_active,
            'sort_order' => $z->sort_order,
            'districts_count' => (int) ($z->districts_count ?? 0),
        ];
    }

    private function district(DeliveryDistrict $d): array
    {
        return [
            'id' => $d->id,
            'name' => $d->name,
            'commune' => (string) $d->commune,
            'delivery_zone_id' => $d->delivery_zone_id,
            'is_active' => $d->is_active,
        ];
    }

    private function slot(DeliverySlot $s): array
    {
        return [
            'id' => $s->id,
            'weekday' => $s->weekday,
            'starts_at' => $s->starts_at,
            'ends_at' => $s->ends_at,
            'capacity' => $s->capacity,
            'lead_minutes' => $s->lead_minutes,
            'is_active' => $s->is_active,
        ];
    }

    private function closure(DeliveryClosure $c): array
    {
        return ['id' => $c->id, 'date' => substr((string) $c->date, 0, 10), 'reason' => (string) $c->reason];
    }
}
