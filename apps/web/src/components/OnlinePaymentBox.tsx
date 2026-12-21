import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, ExternalLink, Loader2, RefreshCw } from 'lucide-react';
import {
  apiGetOnlinePaymentStatus,
  apiStartOnlinePayment,
  errorMessage,
  paymentModeLabel,
  type OnlinePaymentState,
} from '@lumoo/core';
import { OnlinePayLogo } from './PaymentLogos';

const POLL_MS = 5000;
const POLL_FOR_MS = 15 * 60 * 1000;

/**
 * Onglet vide ouvert PENDANT le clic (sinon le navigateur bloque la fenêtre qui s'ouvre après
 * l'appel à l'API). Il reçoit ensuite l'adresse de la page NG Pay (goToPayment).
 */
export function openPaymentTab(): Window | null {
  const tab = window.open('about:blank', '_blank');
  if (tab) tab.opener = null; // la page de paiement ne peut pas agir sur Lumoo
  return tab;
}

/**
 * Demande le lien NG Pay et l'ouvre dans l'onglet préparé (ou dans cette page si le navigateur a
 * refusé l'onglet). Renvoie l'état du paiement (déjà payé : aucun onglet n'est ouvert).
 */
export async function goToPayment(orderId: string, tab: Window | null): Promise<OnlinePaymentState> {
  try {
    const state = await apiStartOnlinePayment(orderId);
    if (state.paid || !state.paymentUrl) {
      tab?.close();
    } else if (tab && !tab.closed) {
      tab.location.href = state.paymentUrl;
    } else {
      window.location.href = state.paymentUrl;
    }
    return state;
  } catch (e) {
    tab?.close();
    throw e;
  }
}

function priceF(n: number) {
  return `${n.toLocaleString('fr-FR')} F`;
}

/**
 * Paiement en ligne d'une commande « ngpay » : bouton « Payer », puis vérification toutes les 5 s
 * (et au retour sur l'onglet) jusqu'à ce que l'API confirme le paiement auprès de NG Pay.
 */
export default function OnlinePaymentBox({
  order,
  started = false,
  onPaid,
}: {
  order: { id: string; totalPrice: number; amountDue?: number; paidAt?: string | null; paidVia?: string | null };
  /** Le paiement a déjà été lancé (ex. au moment de commander) : on vérifie tout de suite. */
  started?: boolean;
  onPaid?: (state: OnlinePaymentState) => void;
}) {
  const [state, setState] = useState<OnlinePaymentState>({
    paid: !!order.paidAt,
    paidAt: order.paidAt ?? null,
    paidVia: order.paidVia ?? null,
  });
  const [opening, setOpening] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [watchingSince, setWatchingSince] = useState<number | null>(started ? Date.now() : null);
  const onPaidRef = useRef(onPaid);
  onPaidRef.current = onPaid;

  const apply = useCallback((next: OnlinePaymentState) => {
    setState(next);
    if (next.paid) {
      setWatchingSince(null);
      onPaidRef.current?.(next);
    }
  }, []);

  const check = useCallback(async (showSpinner: boolean) => {
    if (showSpinner) setChecking(true);
    try {
      const next = await apiGetOnlinePaymentStatus(order.id);
      apply(next);
      if (showSpinner) {
        setError('');
        setInfo(next.paid ? '' : 'Paiement pas encore reçu. S’il vient d’être fait, patientez quelques secondes puis vérifiez à nouveau.');
      }
    } catch (e) {
      if (showSpinner) setError(errorMessage(e));
    } finally {
      if (showSpinner) setChecking(false);
    }
  }, [apply, order.id]);

  // Pendant que le client paie dans l'autre onglet : vérification régulière, et dès qu'il revient.
  useEffect(() => {
    if (state.paid || watchingSince === null) return;
    const timer = window.setInterval(() => {
      if (Date.now() - watchingSince > POLL_FOR_MS) setWatchingSince(null);
      else if (document.visibilityState === 'visible') void check(false);
    }, POLL_MS);
    const onBack = () => document.visibilityState === 'visible' && void check(false);
    document.addEventListener('visibilitychange', onBack);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onBack);
    };
  }, [state.paid, watchingSince, check]);

  const pay = async () => {
    const tab = openPaymentTab();
    setOpening(true);
    setError('');
    setInfo('');
    try {
      apply(await goToPayment(order.id, tab));
      setWatchingSince(Date.now());
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setOpening(false);
    }
  };

  if (state.paid) {
    const via = paymentModeLabel(state.paidVia);
    return (
      <div role="status" className="flex items-start gap-3 rounded-2xl border border-green-200 bg-green-50 p-4 text-left">
        <CheckCircle2 size={24} className="mt-0.5 shrink-0 text-green-700" aria-hidden="true" />
        <div>
          <p className="font-bold text-green-900">Paiement reçu{via ? ` (${via})` : ''}</p>
          <p className="text-sm text-green-800">{priceF(order.amountDue ?? order.totalPrice)} payés en ligne. Merci ! Nous préparons votre commande.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4 text-left">
      <div className="flex items-start gap-3">
        <OnlinePayLogo className="h-10 w-10 shrink-0" />
        <div>
          <p className="font-bold text-gray-900">Paiement en ligne : {priceF(order.amountDue ?? order.totalPrice)}</p>
          <p className="text-sm text-gray-600">Orange Money, Moov Money, Wave, Sama Money ou carte bancaire, sur la page sécurisée NG Pay.</p>
        </div>
      </div>

      <button
        type="button"
        onClick={pay}
        disabled={opening}
        className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-green-600 to-emerald-700 px-4 py-3 font-bold text-white shadow-lg shadow-green-200 transition-[box-shadow,opacity,transform] duration-150 hover:shadow-xl active:scale-95 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:ring-offset-2 motion-reduce:transform-none"
      >
        {opening ? <Loader2 size={18} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <ExternalLink size={18} aria-hidden="true" />}
        {watchingSince !== null ? 'Rouvrir la page de paiement' : `Payer ${priceF(order.amountDue ?? order.totalPrice)}`}
      </button>

      {watchingSince !== null ? (
        <p className="flex items-center gap-2 text-sm text-gray-700" aria-live="polite">
          <Loader2 size={16} className="shrink-0 animate-spin text-green-700 motion-reduce:animate-none" aria-hidden="true" />
          Payez dans l’onglet NG Pay : cette page se met à jour toute seule.
        </p>
      ) : null}

      <button
        type="button"
        onClick={() => void check(true)}
        disabled={checking}
        className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl text-sm font-semibold text-gray-700 transition-colors duration-200 hover:bg-gray-100 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600"
      >
        <RefreshCw size={16} className={checking ? 'animate-spin motion-reduce:animate-none' : ''} aria-hidden="true" />
        J’ai payé : vérifier
      </button>

      {info ? <p role="status" className="text-sm text-gray-700">{info}</p> : null}
      {error ? <p role="alert" className="text-sm font-medium text-red-700">{error}</p> : null}
    </div>
  );
}
