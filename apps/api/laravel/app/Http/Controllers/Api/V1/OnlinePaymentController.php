<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\OnlinePayment;
use App\Models\Order;
use App\Support\Notifier;
use App\Support\Payment\NgPayClient;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Paiement en ligne d'une commande par NG Pay : Orange Money, Moov Money ou Wave réglé sur « en ligne »
 * dans l'admin (orders.pay_online, fixé à la création de la commande).
 *
 * 1. Le client demande un lien (start) : le montant est TOUJOURS le total de la commande calculé
 *    par le serveur.
 * 2. Il paie sur la page NG Pay (Orange Money, Moov, Wave, Sama Money, carte).
 * 3. NG Pay appelle callback. Ce rappel n'est pas signé : il ne fait que déclencher une
 *    vérification auprès de NG Pay (check/status) ; seule cette réponse marque la commande payée.
 *    Le site interroge aussi status pendant que le client paie (si le rappel n'arrive pas).
 */
class OnlinePaymentController extends Controller
{
    /** Un lien demandé il y a moins de 30 min et pas encore payé est redonné (pas de doublon). */
    private const REUSE_MINUTES = 30;

    /** Au plus une vérification auprès de NG Pay toutes les 5 s par paiement. */
    private const CHECK_EVERY_SECONDS = 5;

    public function __construct(private NgPayClient $ngPay) {}

    /** POST /orders/{id}/payment/ngpay → { payment_url } (ou { paid: true } si déjà payée). */
    public function start(Request $request, string $id): JsonResponse
    {
        $order = $this->ownOrder($request, $id);

        if (! $order->pay_online) {
            return $this->error('Cette commande ne se paie pas en ligne.', 422);
        }
        if ($order->status === Order::STATUS_CANCELLED) {
            return $this->error('Cette commande est annulée.', 422);
        }
        if (! self::available()) {
            return $this->error("Le paiement en ligne n'est pas disponible pour le moment. Choisissez un autre moyen de paiement ou contactez-nous.", 503);
        }

        try {
            // Un lien précédent a peut-être été payé sans que le rappel arrive : on vérifie d'abord,
            // pour ne jamais faire payer deux fois.
            $this->refresh($order, force: true);
            if ($order->paid_at) {
                return response()->json($this->state($order));
            }

            $recent = $order->onlinePayments()
                ->where('status', OnlinePayment::STATUS_PENDING)
                ->whereNotNull('payment_url')
                ->where('created_at', '>', now()->subMinutes(self::REUSE_MINUTES))
                ->latest('id')
                ->first();
            if ($recent) {
                return response()->json(['payment_url' => $recent->payment_url] + $this->state($order));
            }

            $payment = new OnlinePayment();
            $payment->order_id = $order->id;
            $payment->provider = 'ngpay';
            $payment->reference = $order->id.'-'.Str::upper(Str::random(6));
            $payment->amount = $order->total_price;
            $payment->save();

            $payment->payment_url = $this->ngPay->payLink(
                $payment->reference,
                $payment->amount,
                "Commande Lumoo {$order->id}",
                self::callbackUrl(),
            );
            $payment->save();
        } catch (RuntimeException $e) {
            Log::warning('NG Pay : lien de paiement impossible', ['order' => $order->id, 'error' => $e->getMessage()]);

            return $this->error("Le paiement en ligne ne répond pas. Réessayez dans quelques minutes.", 503);
        }

        return response()->json(['payment_url' => $payment->payment_url] + $this->state($order));
    }

    /** GET /orders/{id}/payment → { paid, paid_at, paid_via } (vérifie auprès de NG Pay si besoin). */
    public function status(Request $request, string $id): JsonResponse
    {
        $order = $this->ownOrder($request, $id);

        if (! $order->paid_at && $order->pay_online && NgPayClient::configured()) {
            try {
                $this->refresh($order);
            } catch (RuntimeException $e) {
                Log::warning('NG Pay : vérification impossible', ['order' => $order->id, 'error' => $e->getMessage()]);
            }
        }

        return response()->json($this->state($order));
    }

    /**
     * POST /payments/ngpay/callback (appelé par NG Pay, sans compte) : { orderId, modePayment }.
     * Réponse toujours identique, que la référence existe ou non (rien à apprendre en l'appelant).
     */
    public function callback(Request $request): JsonResponse
    {
        $reference = $request->input('orderId');

        if (is_string($reference) && strlen($reference) <= 64 && NgPayClient::configured()) {
            $payment = OnlinePayment::where('reference', $reference)->first();
            if ($payment && $payment->status !== OnlinePayment::STATUS_PAID) {
                try {
                    $this->check($payment);
                } catch (RuntimeException $e) {
                    Log::warning('NG Pay : rappel non vérifié', ['reference' => $reference, 'error' => $e->getMessage()]);
                }
            }
        }

        return response()->json(['status' => 'OK']);
    }

    /** NG Pay est configuré (identifiants dans le .env). */
    public static function available(): bool
    {
        return NgPayClient::configured();
    }

    public static function callbackUrl(): string
    {
        return config('services.ngpay.callback_url')
            ?: rtrim((string) config('app.url'), '/').'/api/v1/payments/ngpay/callback';
    }

    private function ownOrder(Request $request, string $id): Order
    {
        return $request->user()->orders()->findOrFail(strtoupper($id));
    }

    /** Vérifie les liens en attente de la commande (les plus récents d'abord). */
    private function refresh(Order $order, bool $force = false): void
    {
        $pending = $order->onlinePayments()
            ->where('status', OnlinePayment::STATUS_PENDING)
            ->latest('id')
            ->limit(3)
            ->get();

        foreach ($pending as $payment) {
            if (! $force && $payment->last_checked_at?->gt(now()->subSeconds(self::CHECK_EVERY_SECONDS))) {
                continue;
            }
            if ($this->check($payment)) {
                break;
            }
        }

        $order->refresh();
    }

    /** Demande l'état à NG Pay ; payé → paiement et commande marqués payés (une seule fois). */
    private function check(OnlinePayment $payment): bool
    {
        $payment->forceFill(['last_checked_at' => now()])->save();
        $result = $this->ngPay->checkStatus($payment->reference);
        if (! $result['paid']) {
            return false;
        }

        $newlyPaid = DB::transaction(function () use ($payment, $result) {
            $locked = OnlinePayment::whereKey($payment->id)->lockForUpdate()->first();
            if ($locked->status === OnlinePayment::STATUS_PAID) {
                return null;
            }
            $locked->forceFill([
                'status' => OnlinePayment::STATUS_PAID,
                'mode' => $result['mode'],
                'transaction_id' => $result['transaction_id'],
                'paid_at' => now(),
            ])->save();

            $order = Order::whereKey($locked->order_id)->lockForUpdate()->first();
            if ($order->paid_at) {
                return null;
            }
            $order->forceFill(['paid_at' => now(), 'paid_via' => $result['mode'] ?? 'NGPAY'])->save();

            return $order;
        });

        if ($newlyPaid) {
            Notifier::orderPaid($newlyPaid);
        }

        return true;
    }

    /** @return array{paid: bool, paid_at: ?string, paid_via: ?string} */
    private function state(Order $order): array
    {
        return [
            'paid' => $order->paid_at !== null,
            'paid_at' => $order->paid_at?->toIso8601String(),
            'paid_via' => $order->paid_via,
        ];
    }

    private function error(string $message, int $status): JsonResponse
    {
        return response()->json(['message' => $message], $status);
    }
}
