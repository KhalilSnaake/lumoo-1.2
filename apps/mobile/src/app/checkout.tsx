import { useState, useEffect, type ReactNode } from "react";
import { AccessibilityInfo, View, Text, TextInput, Pressable, ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Check, ChevronLeft, Copy, Lock, Smartphone } from "lucide-react-native";
import * as Clipboard from "expo-clipboard";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { useCart, useOrders, useAuth, apiGetPaymentMethods, usePhoneVerification, isValidPhone, orderWhatsAppMessage, formatPhone, useDeliveryChoice, isDeliveryError, type Order, type PaymentMethod, type PaymentMethodConfig, type PaymentMethodType } from "@lumoo/core";
import { MaliPhoneInput } from "@/components/MaliPhoneInput";
import { PhoneInput } from "@/components/PhoneInput";
import { OnlinePaymentBox } from "@/components/online-payment-box";
import { PhoneVerificationBox } from "@/components/phone-verification";
import { LocationPicker } from "@/components/LocationPicker";
import { DeliveryAddressPicker } from "@/components/delivery-address-picker";
import { DeliveryChoiceSection, DeliveryTotals, DistrictField } from "@/components/delivery-choice";
import { CITIES } from "@/components/CityPicker";
import { OrangeMoneyLogo, MoovMoneyLogo, WaveLogo, CashLogo } from "@/components/PaymentLogos";
import { openOrder } from "@/lib/whatsapp";
import { saveRecentOrder } from "@/lib/recent-orders";
import { getDeviceId } from "@/lib/device-id";

function formatFCFA(n: number) {
  return `${n.toLocaleString("fr-FR")} FCFA`;
}

type Step = "livraison" | "paiement" | "confirmation";

const PM_LOGOS: Record<PaymentMethod, ReactNode> = {
  orange_money: <OrangeMoneyLogo />,
  moov_money: <MoovMoneyLogo />,
  wave: <WaveLogo />,
  livraison: <CashLogo />,
  // Paiement en ligne NG Pay : pas encore géré dans l'app (masqué ci-dessous), seulement sur le site.
  ngpay: <CashLogo />,
};
const PM_DEFAULT: { id: PaymentMethod; name: string; desc: string; type: PaymentMethodType; payUrl: string | null }[] = [
  { id: "orange_money", name: "Orange Money", desc: "Payez avec Orange Money", type: "manual", payUrl: null },
  { id: "moov_money", name: "Moov Money", desc: "Payez avec Moov Money", type: "manual", payUrl: null },
  { id: "wave", name: "Wave", desc: "Payez avec Wave", type: "manual", payUrl: null },
  { id: "livraison", name: "Paiement à la livraison", desc: "Payez en espèces à la réception", type: "cash", payUrl: null },
];

// Paiement en ligne (type 'link') : ouvre la page de paiement hébergée dans le
// navigateur SYSTÈME (sécurisé, pas une WebView) et récupère le résultat via le
// retour deep link. La logique vit côté serveur (pay_url) → nouveau fournisseur =
// aucune nouvelle build. Dormant tant qu'aucune pay_url n'est définie en base.
//
// ⚠️ SÉCURITÉ — AVANT TOUT VRAI PAIEMENT : ne JAMAIS faire confiance au `status`
// du retour (il est forgeable : lumoo://payment-return?status=success). Le vrai
// "payé" doit venir d'un WEBHOOK fournisseur (authentifié) qui marque la commande
// en base ; ici on devra alors RE-VÉRIFIER la commande en base, pas croire l'URL.
// Le montant doit aussi être recalculé côté serveur (pas l'`amount` du client).
async function runHostedPayment(payUrl: string, orderId: string, amount: number): Promise<boolean> {
  const returnUrl = Linking.createURL("payment-return");
  const sep = payUrl.includes("?") ? "&" : "?";
  const url = `${payUrl}${sep}order=${encodeURIComponent(orderId)}&amount=${amount}&return=${encodeURIComponent(returnUrl)}`;
  const result = await WebBrowser.openAuthSessionAsync(url, returnUrl);
  if (result.type !== "success" || !result.url) return false; // annulé / fermé
  const status = Linking.parse(result.url).queryParams?.status;
  return status === "success" || status === "ok" || status === "paid";
}

const STEP_ORDER: Step[] = ["livraison", "paiement", "confirmation"];
const TITLES: Record<Step, string> = { livraison: "Livraison", paiement: "Paiement", confirmation: "Confirmation" };

/**
 * Formulaire de commande en cours, gardé en mémoire tant que l'appli est ouverte : revenir au panier
 * puis rouvrir la commande ne fait rien perdre (nom, téléphone, adresse choisie ou tapée, GPS,
 * paiement). Lié au compte : un autre compte repart d'un formulaire vide. Rien n'est écrit sur le téléphone.
 */
interface CheckoutDraft {
  userId: string | null;
  name: string;
  phone: string;
  address: string;
  city: string;
  gps: { lat?: number; lng?: number };
  saveNewAddress: boolean;
  addressLabel: string;
  paymentMethod: PaymentMethod | "";
  paymentPhone: string;
  picked: string | null;
}
let checkoutDraft: CheckoutDraft | null = null;

export default function CheckoutScreen() {
  const insets = useSafeAreaInsets();
  const { items, totalPrice, clearCart } = useCart();
  const { createOrder } = useOrders();
  const { user, refreshUser } = useAuth();

  const [draft] = useState(() => (checkoutDraft && checkoutDraft.userId === (user?.id ?? null) ? checkoutDraft : null));
  const [step, setStep] = useState<Step>("livraison");
  const [name, setName] = useState(draft?.name ?? "");
  const [phone, setPhone] = useState(draft?.phone ?? "");
  const [address, setAddress] = useState(draft?.address ?? "");
  const [typedCity, setCity] = useState(draft?.city ?? "");
  const [gps, setGps] = useState<{ lat?: number; lng?: number }>(draft?.gps ?? {});
  // Nouvelle adresse : l'ajouter au carnet du client (coché par défaut), avec un nom facultatif.
  const [saveNewAddress, setSaveNewAddress] = useState(draft?.saveNewAddress ?? true);
  const [addressLabel, setAddressLabel] = useState(draft?.addressLabel ?? "");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | "">(draft?.paymentMethod ?? "");
  const [paymentPhone, setPaymentPhone] = useState(draft?.paymentPhone ?? "");
  const [picked, setPicked] = useState<string | null>(draft?.picked ?? null);
  const [orderId, setOrderId] = useState("");
  const [deliveryCode, setDeliveryCode] = useState("");
  // Commande renvoyée par l'API (articles et total calculés par le serveur) : source du message WhatsApp.
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<"id" | "code" | null>(null);
  const [pmConfig, setPmConfig] = useState<PaymentMethodConfig[]>([]);
  // Quartier, créneau et frais (réglés dans la console, onglet Livraison).
  const savedAddress = user?.addresses?.find((a) => a.id === picked);
  const delivery = useDeliveryChoice(totalPrice, true, user?.id ?? null, savedAddress?.deliveryDistrictId ?? null);
  const city = delivery.districtCity ?? typedCity;
  // Commande refusée pour la livraison (créneau complet entre-temps…) : message près du choix.
  const [deliveryError, setDeliveryError] = useState<string | null>(null);

  // Pré-remplir nom + téléphone depuis le profil quand l'utilisateur est connecté
  // (l'adresse seulement au premier passage : un formulaire repris garde l'adresse du client).
  useEffect(() => {
    if (user) {
      setName((prev) => prev || user.name || "");
      setPhone((prev) => prev || user.phone || "");
      if (!draft) {
        setAddress((prev) => prev || user.address || "");
        setCity((prev) => prev || ((CITIES as readonly string[]).includes(user.city ?? "") ? user.city ?? "" : ""));
      }
    }
  }, [user, draft]);

  // Formulaire gardé pour la prochaine ouverture de l'écran de commande.
  useEffect(() => {
    checkoutDraft = {
      userId: user?.id ?? null, name, phone, address, city: typedCity, gps, saveNewAddress, addressLabel, paymentMethod, paymentPhone, picked,
    };
  }, [user?.id, name, phone, address, typedCity, gps, saveNewAddress, addressLabel, paymentMethod, paymentPhone, picked]);

  // Méthodes de paiement : config admin (n'affiche que les `enabled`), repli sur PM_DEFAULT.
  useEffect(() => {
    apiGetPaymentMethods().then(setPmConfig);
  }, []);

  const payments = (
    pmConfig.length
      ? pmConfig.filter((m) => m.enabled).map((m) => ({ id: m.id, name: m.label, desc: m.description, type: m.type, payUrl: m.payUrl }))
      : PM_DEFAULT
  ).map((m) => ({ ...m, logo: PM_LOGOS[m.id] }));
  const selected = payments.find((p) => p.id === paymentMethod);

  // Sans compte : code WhatsApp obligatoire ; il connecte le client (commande rattachée à son compte).
  const phoneVerification = usePhoneVerification(phone, { name });
  const phoneReady = isValidPhone(phone);

  const contactReady = !!(name && phone && address && (city || !delivery.needsCity)) && phoneVerification.canOrder;
  const canProceed = contactReady && !!city && delivery.ready;
  const canPay = !!paymentMethod && (selected?.type !== "manual" || !!paymentPhone);

  const goBack = () => {
    if (step === "paiement") setStep("livraison");
    else if (step === "livraison") router.back();
  };

  const submit = async () => {
    if (!paymentMethod) return;
    setSubmitting(true);
    setError(null);
    try {
      const deviceId = await getDeviceId();
      const order = await createOrder({
        userId: user?.id,
        deviceId,
        items,
        customerName: name,
        customerPhone: phone,
        address,
        city,
        gps_lat: gps.lat,
        gps_lng: gps.lng,
        paymentMethod,
        paymentPhone,
        // Adresse enregistrée sans quartier : l'API y ajoute celui de la commande.
        saveAddress: saveNewAddress || !!savedAddress,
        addressLabel,
        ...delivery.orderFields,
      });
      delivery.setSlot(''); // créneau utilisé : la prochaine commande en choisira un nouveau
      // Adresse peut-être ajoutée au carnet : le compte est rechargé (sans bloquer la suite).
      if (saveNewAddress || savedAddress) refreshUser().catch(() => undefined);
      setOrderId(order.id);
      setCreatedOrder(order);
      setDeliveryCode(order.deliveryCode);

      // Paiement en ligne (type 'link') : page hébergée + retour deep link sécurisé.
      if (selected?.type === "link" && selected.payUrl) {
        const paid = await runHostedPayment(selected.payUrl, order.id, order.amountDue ?? order.totalPrice);
        if (!paid) {
          setError("Le paiement n'a pas été confirmé. Réessaie ou choisis un autre mode.");
          return;
        }
      }

      // Persistance locale : permet de re-suivre la commande sans compte (surtout les invités).
      void saveRecentOrder({
        id: order.id,
        code: order.deliveryCode,
        date: order.createdAt ?? new Date().toISOString(),
        total: order.amountDue ?? order.totalPrice,
      });
      setStep("confirmation");
    } catch (e) {
      const message = e instanceof Error ? e.message : "Une erreur est survenue. Réessaie.";
      // Places rechargées ; refus lié à la livraison : retour au choix du créneau ou du quartier.
      delivery.reload();
      if (isDeliveryError(e)) {
        setDeliveryError(message);
        setStep("livraison");
      } else {
        setError(message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const copy = async (what: "id" | "code") => {
    await Clipboard.setStringAsync(what === "id" ? orderId : deliveryCode);
    setCopied(what);
    AccessibilityInfo.announceForAccessibility(what === "id" ? "Numéro de commande copié" : "Code de livraison copié");
    setTimeout(() => setCopied((c) => (c === what ? null : c)), 2000);
  };

  const sendWhatsApp = () => {
    if (!createdOrder) return;
    // Même message que le site, construit à partir de la commande enregistrée (pas du panier).
    openOrder(`${orderWhatsAppMessage(createdOrder)}\nLivraison : ${name}, ${city} — ${formatPhone(phone)}`);
  };

  const finish = () => {
    clearCart();
    router.replace("/(tabs)");
  };

  return (
    <View className="flex-1 bg-gray-50" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center border-b border-gray-100 bg-white px-3 py-3">
        {step !== "confirmation" ? (
          <Pressable onPress={goBack} hitSlop={8} accessibilityLabel="Retour" className="h-10 w-10 items-center justify-center rounded-full active:bg-gray-100">
            <ChevronLeft size={22} color="#374151" />
          </Pressable>
        ) : (
          <View className="w-10" />
        )}
        <Text className="ml-1 font-display text-lg text-ink">{TITLES[step]}</Text>
        <View className="ml-auto flex-row gap-1.5">
          {STEP_ORDER.map((s, i) => (
            <View key={s} className={`h-1.5 w-6 rounded-full ${STEP_ORDER.indexOf(step) >= i ? "bg-brand" : "bg-gray-200"}`} />
          ))}
        </View>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView contentContainerClassName="p-4 pb-40" keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
        {step === "livraison" ? (
          <View className="gap-4">
            <DeliveryTotals subtotal={totalPrice} choice={delivery} />
            <View>
              <Text className="mb-1 ml-1 font-body-semibold text-xs text-muted">Nom complet *</Text>
              <TextInput value={name} onChangeText={setName} placeholder="Ex : Aïssata Traoré" placeholderTextColor="#9CA3AF" accessibilityLabel="Nom complet" className="min-h-12 rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 font-body text-gray-900" />
            </View>
            <PhoneInput value={phone} onChange={setPhone} label="Téléphone (WhatsApp) *" />
            <PhoneVerificationBox verification={phoneVerification} phoneReady={phoneReady} />
            <DeliveryAddressPicker
              addresses={user?.addresses ?? []}
              address={address}
              city={city}
              showCity={delivery.needsCity}
              districtField={<DistrictField choice={delivery} />}
              onChange={(p) => {
                setAddress(p.address);
                setCity(p.city);
                if ("gps_lat" in p) setGps({ lat: p.gps_lat, lng: p.gps_lng });
                if ("districtId" in p) delivery.setDistrictId(p.districtId ?? null);
              }}
              save={saveNewAddress}
              onSaveChange={setSaveNewAddress}
              label={addressLabel}
              onLabelChange={setAddressLabel}
              initialSelected={draft?.picked ?? null}
              onSelectedChange={setPicked}
            />
            <DeliveryChoiceSection choice={delivery} savedAddress={!!savedAddress} districtInAddress={!savedAddress} />
            <View>
              <Text className="mb-1 ml-1 font-body-semibold text-xs text-muted">Localisation (GPS) — optionnel</Text>
              <LocationPicker lat={gps.lat} lng={gps.lng} onChange={(la, ln) => setGps({ lat: la, lng: ln })} />
            </View>
            {deliveryError ? (
              <Text accessibilityRole="alert" className="rounded-2xl bg-red-50 p-3 font-body-semibold text-sm text-red-700">{deliveryError}</Text>
            ) : null}
            <Pressable onPress={() => { setDeliveryError(null); setStep("paiement"); }} disabled={!canProceed} accessibilityRole="button" accessibilityState={{ disabled: !canProceed }} className={`mt-2 h-12 items-center justify-center rounded-2xl bg-brand active:opacity-80 ${!canProceed ? "opacity-40" : ""}`}>
              <Text className="font-display-semibold text-white">Continuer vers le paiement</Text>
            </Pressable>
            {contactReady && delivery.missing ? (
              <Text className="text-center font-body text-sm text-gray-600">{delivery.missing}</Text>
            ) : null}
          </View>
        ) : null}

        {step === "paiement" ? (
          <View className="gap-3">
            <Text className="text-center font-display text-lg text-ink">Mode de paiement</Text>
            {payments.map((m) => (
              <Pressable key={m.id} onPress={() => setPaymentMethod(m.id)} accessibilityRole="button" accessibilityState={{ selected: paymentMethod === m.id }} className={`flex-row items-center gap-3 rounded-2xl border-2 bg-white p-4 ${paymentMethod === m.id ? "border-brand" : "border-gray-100"}`}>
                {m.logo}
                <View className="flex-1">
                  <Text className="font-display text-gray-800">{m.name}</Text>
                  <Text className="font-body text-[11px] text-gray-400">{m.desc}</Text>
                </View>
              </Pressable>
            ))}
            {selected?.type === "manual" ? (
              <MaliPhoneInput value={paymentPhone} onChange={setPaymentPhone} label="Numéro de paiement *" />
            ) : null}
            {error ? <Text className="text-center font-body text-sm text-red-600">{error}</Text> : null}
            <Pressable onPress={submit} disabled={!canPay || submitting} accessibilityRole="button" className={`mt-2 h-12 flex-row items-center justify-center rounded-2xl bg-brand active:opacity-80 ${!canPay || submitting ? "opacity-50" : ""}`}>
              {submitting ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text className="font-display-semibold text-white">
                  {selected?.type === "cash" ? "Confirmer la commande" : `Payer ${formatFCFA(delivery.amountDue)}`}
                </Text>
              )}
            </Pressable>
          </View>
        ) : null}

        {step === "confirmation" ? (
          <View className="items-center gap-5 pt-8">
            <Text className="text-6xl">🎉</Text>
            <Text className="font-display text-2xl text-ink">Commande réussie !</Text>
            <View className="w-full items-center rounded-3xl border border-green-100 bg-green-50 p-5">
              <Text className="font-body text-[11px] uppercase tracking-widest text-green-700">Numéro de commande et code de suivi</Text>
              <View className="mt-1 flex-row items-center gap-1">
                <Text selectable className="shrink font-display text-xl text-green-800">{orderId}</Text>
                <Pressable
                  onPress={() => copy("id")}
                  accessibilityRole="button"
                  accessibilityLabel={copied === "id" ? "Numéro de commande copié" : "Copier le numéro de commande"}
                  className="h-11 w-11 items-center justify-center rounded-full active:bg-green-100"
                >
                  {copied === "id" ? <Check size={20} color="#166534" /> : <Copy size={20} color="#166534" />}
                </Pressable>
              </View>
            </View>
            <View className="w-full items-center rounded-3xl bg-brand p-5">
              <View className="flex-row items-center gap-1.5">
                <Lock size={12} color="#ffffff" />
                <Text className="font-body text-[11px] uppercase tracking-widest text-white">Code de livraison</Text>
              </View>
              <View className="mt-1 flex-row items-center gap-1">
                <Text selectable className="font-display text-3xl text-white" style={{ letterSpacing: 6 }}>{deliveryCode}</Text>
                <Pressable
                  onPress={() => copy("code")}
                  accessibilityRole="button"
                  accessibilityLabel={copied === "code" ? "Code de livraison copié" : "Copier le code de livraison"}
                  className="h-11 w-11 items-center justify-center rounded-full active:bg-white/20"
                >
                  {copied === "code" ? <Check size={22} color="#ffffff" /> : <Copy size={22} color="#ffffff" />}
                </Pressable>
              </View>
              <Text className="mt-1 text-center font-body text-xs text-white">Garde ce code : tu le donnes au livreur à la réception.</Text>
            </View>
            {createdOrder?.payOnline ? (
              <OnlinePaymentBox order={createdOrder} methodLabel={selected?.name} autoStart />
            ) : null}
            <View accessibilityRole="text" className="w-full flex-row items-start gap-2 rounded-2xl border border-green-100 bg-white p-4">
              <Smartphone size={20} color="#15803d" />
              <Text className="flex-1 font-body text-sm text-gray-700">
                <Text className="font-display-semibold text-gray-900">Retrouve tes commandes à tout moment avec ton numéro.</Text>{" "}
                Onglet Compte : connexion avec ton numéro et un code WhatsApp, sans mot de passe.
              </Text>
            </View>
            <Pressable onPress={sendWhatsApp} accessibilityRole="button" accessibilityLabel="Confirmer par WhatsApp" className="h-12 w-full flex-row items-center justify-center gap-2 rounded-2xl bg-whatsapp active:opacity-90">
              <Text className="font-display-semibold text-white">Confirmer par WhatsApp</Text>
            </Pressable>
            <Pressable onPress={finish} accessibilityRole="button" className="h-12 w-full items-center justify-center rounded-2xl bg-gray-100 active:opacity-80">
              <Text className="font-body-semibold text-gray-600">Retour à la boutique</Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
