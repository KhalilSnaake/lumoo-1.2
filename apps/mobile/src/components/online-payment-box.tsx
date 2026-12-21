import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, Pressable, Text, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { CheckCircle2, ExternalLink, RefreshCw } from "lucide-react-native";
import {
  apiGetOnlinePaymentStatus,
  apiStartOnlinePayment,
  errorMessage,
  paymentModeLabel,
  type OnlinePaymentState,
} from "@lumoo/core";

const POLL_MS = 5000;
const POLL_FOR_MS = 15 * 60 * 1000;

function priceF(n: number) {
  return `${n.toLocaleString("fr-FR")} FCFA`;
}

/**
 * Paiement en ligne par NG Pay d'une commande Orange Money, Moov Money ou Wave réglé sur « en ligne ».
 * « Payer » ouvre la page NG Pay dans le navigateur du téléphone (pas une WebView). Au retour dans
 * l'appli, et toutes les 5 s, on demande à l'API si NG Pay a confirmé le paiement : seule cette
 * réponse compte, jamais un retour d'URL.
 */
export function OnlinePaymentBox({
  order,
  methodLabel,
  autoStart = false,
  onPaid,
}: {
  order: { id: string; totalPrice: number; amountDue?: number; paidAt?: string | null; paidVia?: string | null };
  /** « Orange Money », « Wave »… : le moyen choisi par le client. */
  methodLabel?: string;
  /** Ouvre la page de paiement tout de suite (juste après la commande). */
  autoStart?: boolean;
  onPaid?: (state: OnlinePaymentState) => void;
}) {
  const [state, setState] = useState<OnlinePaymentState>({
    paid: !!order.paidAt,
    paidAt: order.paidAt ?? null,
    paidVia: order.paidVia ?? null,
  });
  const [opening, setOpening] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [watchingSince, setWatchingSince] = useState<number | null>(null);
  const onPaidRef = useRef(onPaid);
  onPaidRef.current = onPaid;

  const apply = useCallback((next: OnlinePaymentState) => {
    setState(next);
    if (next.paid) {
      setWatchingSince(null);
      onPaidRef.current?.(next);
    }
  }, []);

  const check = useCallback(
    async (showSpinner: boolean) => {
      if (showSpinner) setChecking(true);
      try {
        const next = await apiGetOnlinePaymentStatus(order.id);
        apply(next);
        if (showSpinner) {
          setError("");
          setInfo(next.paid ? "" : "Paiement pas encore reçu. S'il vient d'être fait, patiente quelques secondes puis vérifie à nouveau.");
        }
      } catch (e) {
        if (showSpinner) setError(errorMessage(e));
      } finally {
        if (showSpinner) setChecking(false);
      }
    },
    [apply, order.id],
  );

  const pay = useCallback(async () => {
    setOpening(true);
    setError("");
    setInfo("");
    try {
      const started = await apiStartOnlinePayment(order.id);
      apply(started);
      if (started.paid || !started.paymentUrl) return;
      setWatchingSince(Date.now());
      // Le navigateur se ferme quand le client revient dans l'appli : on vérifie aussitôt.
      await WebBrowser.openBrowserAsync(started.paymentUrl, { showTitle: true, enableBarCollapsing: true });
      void check(false);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setOpening(false);
    }
  }, [apply, check, order.id]);

  // Juste après la commande : la page de paiement s'ouvre toute seule (une fois).
  const autoStarted = useRef(false);
  useEffect(() => {
    if (autoStart && !autoStarted.current && !state.paid) {
      autoStarted.current = true;
      void pay();
    }
  }, [autoStart, pay, state.paid]);

  // Pendant que le client paie : vérification régulière, et dès qu'il revient dans l'appli.
  useEffect(() => {
    if (state.paid || watchingSince === null) return;
    const timer = setInterval(() => {
      if (Date.now() - watchingSince > POLL_FOR_MS) setWatchingSince(null);
      else if (AppState.currentState === "active") void check(false);
    }, POLL_MS);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") void check(false);
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [state.paid, watchingSince, check]);

  if (state.paid) {
    const via = paymentModeLabel(state.paidVia);
    return (
      <View accessibilityRole="alert" accessibilityLiveRegion="polite" className="w-full flex-row items-start gap-3 rounded-2xl border border-green-200 bg-green-50 p-4">
        <CheckCircle2 size={24} color="#15803d" />
        <View className="flex-1">
          <Text className="font-display-semibold text-base text-green-900">Paiement reçu{via ? ` (${via})` : ""}</Text>
          <Text className="mt-0.5 font-body text-sm text-green-800">
            {priceF(order.amountDue ?? order.totalPrice)} payés en ligne. Merci ! Nous préparons ta commande.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View className="w-full gap-3 rounded-2xl border border-gray-200 bg-white p-4">
      <View>
        <Text className="font-display-semibold text-base text-gray-900">
          Payer {methodLabel ? `avec ${methodLabel} ` : ""}: {priceF(order.amountDue ?? order.totalPrice)}
        </Text>
        <Text className="mt-0.5 font-body text-sm text-gray-600">
          Sur la page sécurisée NG Pay. La commande passe « payée » toute seule dès que le paiement est reçu.
        </Text>
      </View>

      <Pressable
        onPress={() => void pay()}
        disabled={opening}
        accessibilityRole="button"
        accessibilityState={{ disabled: opening, busy: opening }}
        className={`min-h-12 flex-row items-center justify-center gap-2 rounded-2xl bg-brand px-4 active:scale-95 ${opening ? "opacity-60" : ""}`}
      >
        {opening ? <ActivityIndicator color="#ffffff" /> : <ExternalLink size={18} color="#ffffff" />}
        <Text className="font-display-semibold text-base text-white">
          {watchingSince !== null ? "Rouvrir la page de paiement" : `Payer ${priceF(order.amountDue ?? order.totalPrice)}`}
        </Text>
      </Pressable>

      {watchingSince !== null ? (
        <View className="flex-row items-center gap-2">
          <ActivityIndicator size="small" color="#15803d" />
          <Text accessibilityLiveRegion="polite" className="flex-1 font-body text-sm text-gray-700">
            Paie sur la page NG Pay puis reviens ici : l'écran se met à jour tout seul.
          </Text>
        </View>
      ) : null}

      <Pressable
        onPress={() => void check(true)}
        disabled={checking}
        accessibilityRole="button"
        className="min-h-11 flex-row items-center justify-center gap-2 rounded-xl active:bg-gray-100"
      >
        {checking ? <ActivityIndicator size="small" color="#374151" /> : <RefreshCw size={16} color="#374151" />}
        <Text className="font-body-semibold text-sm text-gray-700">J'ai payé : vérifier</Text>
      </Pressable>

      {info ? <Text accessibilityLiveRegion="polite" className="font-body text-sm text-gray-700">{info}</Text> : null}
      {error ? <Text accessibilityRole="alert" className="font-body-semibold text-sm text-red-700">{error}</Text> : null}
    </View>
  );
}
