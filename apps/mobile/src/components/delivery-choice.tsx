import { useMemo, useState } from "react";
import { Modal, Pressable, SectionList, Text, TextInput, View } from "react-native";
import { Check, ChevronDown, Clock, Gift, Info, MapPin, RefreshCw, Search, Truck, X } from "lucide-react-native";
import {
  ASAP,
  deliveryDayHeading,
  deliveryHour,
  formatDayMonth,
  groupDistrictsByCommune,
  groupSlotsByDay,
  slotKey,
  type DeliveryChoice,
  type DeliveryDistrictOption,
} from "@lumoo/core";

const fcfa = (n: number) => `${n.toLocaleString("fr-FR")} FCFA`;
const BRAND = "#16a34a";

/**
 * Quartier et créneau de livraison à la commande, avec les messages d'offre, de livraison offerte
 * et de minimum. Même logique que le site (hook partagé useDeliveryChoice). Tout éteint dans la
 * console : rien de plus ne s'affiche.
 */
export function DeliveryChoiceSection({ choice, savedAddress = false, districtInAddress = false }: {
  choice: DeliveryChoice;
  /** Adresse enregistrée choisie : son quartier est repris, ou demandé une seule fois. */
  savedAddress?: boolean;
  /** Nouvelle adresse : le quartier est demandé dans le bloc adresse (DistrictField). */
  districtInAddress?: boolean;
}) {
  const { options, loadError, reload, slot, setSlot, quote } = choice;

  if (!options) {
    return loadError ? (
      <View accessibilityRole="alert" className="flex-row items-center gap-3 rounded-2xl border border-gray-200 bg-white p-3">
        <Info size={20} color="#dc2626" />
        <Text className="flex-1 font-body text-sm text-gray-800">Impossible de charger les options de livraison. Vérifie ta connexion.</Text>
        <Pressable onPress={reload} accessibilityRole="button" className="min-h-11 flex-row items-center gap-1.5 rounded-full border border-gray-200 px-4 active:bg-gray-100">
          <RefreshCw size={16} color={BRAND} />
          <Text className="font-body-semibold text-sm text-green-800">Réessayer</Text>
        </Pressable>
      </View>
    ) : (
      // Place réservée pendant le chargement (pas de saut de contenu).
      <View accessibilityElementsHidden className="h-12 rounded-2xl bg-gray-100" />
    );
  }

  const openSlots = options.slots.filter((s) => s.open);

  return (
    <View className="gap-4">
      {options.launchOffer ? (
        <View className="flex-row items-center gap-2 rounded-2xl bg-green-50 p-3">
          <Gift size={20} color="#166534" />
          <Text className="flex-1 font-body-semibold text-sm text-green-800">
            Livraison offerte jusqu'au {formatDayMonth(options.launchOffer.endsOn)} !
          </Text>
        </View>
      ) : null}

      {choice.districtFromAddress ? (
        <View className="ml-1 flex-row items-center gap-1.5">
          <MapPin size={16} color={BRAND} />
          <Text className="flex-1 font-body text-sm text-gray-700">
            Quartier : <Text className="font-body-semibold text-gray-900">{choice.districtName}</Text>
            {quote.fee === 0 ? " · livraison offerte" : ` · livraison ${fcfa(quote.fee)}`}
          </Text>
        </View>
      ) : null}

      {!districtInAddress ? <DistrictField choice={choice} savedAddress={savedAddress} /> : null}

      {choice.showSlots ? (
        <View accessibilityRole="radiogroup" accessibilityLabel="Créneau de livraison">
          <View className="mb-2 ml-1 flex-row items-center gap-1">
            <Clock size={14} color={BRAND} />
            <Text className="font-body-semibold text-xs text-muted">Quand veux-tu être livré ?{choice.needsSlot ? " *" : ""}</Text>
          </View>
          <View className="gap-3">
            {options.asapEnabled ? (
              <SlotChip selected={slot === ASAP} onPress={() => setSlot(ASAP)} label="Dès que possible" wide />
            ) : null}
            {groupSlotsByDay(options.slots).map(([date, slots]) => (
              <View key={date}>
                <Text className="mb-1.5 ml-1 font-body-semibold text-sm text-gray-600">{deliveryDayHeading(date)}</Text>
                <View className="flex-row flex-wrap gap-2">
                  {slots.map((s) => {
                    const key = slotKey(s);
                    const few = s.open && s.remaining != null && s.remaining <= 2;
                    const label = `${deliveryHour(s.start)} – ${deliveryHour(s.end)}`;
                    return (
                      <SlotChip
                        key={key}
                        selected={slot === key}
                        disabled={!s.open}
                        onPress={() => setSlot(key)}
                        label={label}
                        note={!s.open ? "complet" : few ? `${s.remaining} place${(s.remaining ?? 0) > 1 ? "s" : ""}` : undefined}
                        a11yLabel={`${deliveryDayHeading(date)}, ${label}${!s.open ? ", complet" : ""}`}
                      />
                    );
                  })}
                </View>
              </View>
            ))}
            {openSlots.length === 0 && !options.asapEnabled ? (
              <Text className="rounded-2xl bg-gray-100 p-3 font-body text-sm text-gray-800">
                Aucun créneau libre pour le moment. Réessaie un peu plus tard ou écris-nous sur WhatsApp.
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}

      {quote.missingForFree != null && quote.missingForFree > 0 ? (
        <View className="flex-row items-center gap-2 rounded-2xl bg-gray-100 p-3">
          <Truck size={20} color={BRAND} />
          <Text className="flex-1 font-body text-sm text-gray-800">
            Plus que <Text className="font-display-semibold">{fcfa(quote.missingForFree)}</Text> d'articles pour la livraison offerte.
          </Text>
        </View>
      ) : null}

      {quote.missingForMinimum > 0 && options.minOrderAmount != null ? (
        <View accessibilityRole="alert" className="flex-row items-center gap-2 rounded-2xl bg-red-50 p-3">
          <Info size={20} color="#b91c1c" />
          <Text className="flex-1 font-body text-sm text-red-700">
            Commande minimum : {fcfa(options.minOrderAmount)}. Ajoute encore {fcfa(quote.missingForMinimum)} d'articles.
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/** Choix du quartier, avec le prix. Rien si le quartier vient déjà de l'adresse enregistrée. */
export function DistrictField({ choice, savedAddress = false }: { choice: DeliveryChoice; savedAddress?: boolean }) {
  const { options, districtId, setDistrictId, quote } = choice;
  if (!options || !choice.needsDistrict || choice.districtFromAddress) return null;
  const district = options.districts.find((d) => d.id === districtId);
  return (
    <View>
      <View className="mb-1 ml-1 flex-row items-center gap-1">
        <MapPin size={14} color={BRAND} />
        <Text className="font-body-semibold text-xs text-muted">Quartier de livraison *</Text>
      </View>
      <DistrictPicker districts={options.districts} value={district} onChange={setDistrictId} />
      <Text className="ml-1 mt-1.5 font-body text-sm text-gray-600">
        {!district
          ? `${savedAddress ? "Demandé une seule fois : il sera gardé avec ton adresse. " : ""}Ton quartier n'est pas dans la liste ? Écris-nous sur WhatsApp.`
          : quote.fee === 0
            ? `Livraison offerte${quote.baseFee > 0 ? ` (au lieu de ${fcfa(quote.baseFee)})` : ""}`
            : `Livraison : ${fcfa(quote.fee)}`}
      </Text>
    </View>
  );
}

function SlotChip({ selected, disabled, onPress, label, note, a11yLabel, wide }: {
  selected: boolean; disabled?: boolean; onPress: () => void; label: string; note?: string; a11yLabel?: string; wide?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityLabel={a11yLabel ?? label}
      accessibilityState={{ selected, disabled: !!disabled }}
      className={`min-h-12 items-center justify-center rounded-2xl border-2 px-4 py-1.5 active:opacity-80 ${wide ? "w-full" : ""} ${
        disabled ? "border-gray-200 bg-gray-100" : selected ? "border-brand bg-brand" : "border-gray-200 bg-white"
      }`}
    >
      <Text
        className={`font-display-semibold text-[15px] ${disabled ? "text-gray-500 line-through" : selected ? "text-white" : "text-gray-800"}`}
      >
        {label}
      </Text>
      {note ? (
        <Text className={`font-body-semibold text-xs ${selected ? "text-white" : disabled ? "text-gray-500" : "text-red-700"}`}>{note}</Text>
      ) : null}
    </Pressable>
  );
}

/** Liste des quartiers en feuille du bas, avec recherche (65 quartiers à Bamako). */
export function DistrictPicker({ districts, value, onChange }: {
  districts: DeliveryDistrictOption[];
  value: DeliveryDistrictOption | undefined;
  onChange: (id: number | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const sections = useMemo(() => {
    const q = query.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    const list = q
      ? districts.filter((d) => `${d.name} ${d.commune}`.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").includes(q))
      : districts;
    return groupDistrictsByCommune(list).map(([title, data]) => ({ title, data }));
  }, [districts, query]);

  const close = () => { setOpen(false); setQuery(""); };

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={value ? `Quartier : ${value.name}. Changer` : "Choisir le quartier de livraison"}
        className="min-h-12 flex-row items-center justify-between rounded-2xl border border-gray-200 bg-gray-50 px-4"
      >
        <Text className={`font-body ${value ? "text-gray-900" : "text-gray-500"}`}>{value ? value.name : "Choisir le quartier"}</Text>
        <ChevronDown size={18} color="#6B7280" />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
        <Pressable onPress={close} className="flex-1 justify-end bg-black/40">
          <Pressable className="max-h-[80%] rounded-t-3xl bg-white pb-8 pt-2">
            <View className="mx-auto my-2 h-1 w-10 rounded-full bg-gray-200" />
            <View className="flex-row items-center justify-between px-5 py-1">
              <Text className="font-display text-lg text-ink">Choisir le quartier</Text>
              <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Fermer" className="h-11 w-11 items-center justify-center rounded-full active:bg-gray-100">
                <X size={20} color="#374151" />
              </Pressable>
            </View>
            <View className="mx-5 mb-2 min-h-12 flex-row items-center gap-2 rounded-2xl border border-gray-200 bg-gray-50 px-3">
              <Search size={18} color="#6B7280" />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Rechercher un quartier"
                placeholderTextColor="#6B7280"
                accessibilityLabel="Rechercher un quartier"
                autoCorrect={false}
                className="flex-1 py-2 font-body text-base text-gray-900"
              />
            </View>
            <SectionList
              sections={sections}
              keyExtractor={(d) => String(d.id)}
              keyboardShouldPersistTaps="handled"
              stickySectionHeadersEnabled
              renderSectionHeader={({ section }) => (
                <Text className="bg-white px-5 pb-1 pt-3 font-body-semibold text-xs uppercase tracking-wide text-gray-500">{section.title}</Text>
              )}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => { onChange(item.id); close(); }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: value?.id === item.id }}
                  className="min-h-12 flex-row items-center justify-between px-5 active:bg-gray-50"
                >
                  <Text className="font-body text-base text-gray-800">{item.name}</Text>
                  {value?.id === item.id ? <Check size={18} color={BRAND} /> : null}
                </Pressable>
              )}
              ListEmptyComponent={<Text className="px-5 py-4 font-body text-gray-600">Aucun quartier trouvé.</Text>}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

/** Articles / Livraison / Total à payer. */
export function DeliveryTotals({ subtotal, choice }: { subtotal: number; choice: DeliveryChoice }) {
  const { quote, options } = choice;
  const pendingDistrict = choice.needsDistrict && choice.districtId == null;
  const deliveryText = !options ? "…" : pendingDistrict ? "selon le quartier" : quote.fee === 0 ? "Offerte" : fcfa(quote.fee);
  return (
    <View className="gap-1.5 rounded-2xl border border-green-100 bg-green-50 p-4">
      <View className="flex-row justify-between">
        <Text className="font-body text-gray-700">Articles</Text>
        <Text className="font-body-semibold text-gray-900">{fcfa(subtotal)}</Text>
      </View>
      <View className="flex-row justify-between">
        <Text className="font-body text-gray-700">Livraison</Text>
        <View className="flex-row items-center gap-1.5">
          {options && !pendingDistrict && quote.fee === 0 && quote.baseFee > 0 ? (
            <Text className="font-body text-gray-500 line-through">{fcfa(quote.baseFee)}</Text>
          ) : null}
          <Text className={`font-body-semibold ${quote.fee === 0 && options && !pendingDistrict ? "text-green-800" : "text-gray-900"}`}>{deliveryText}</Text>
        </View>
      </View>
      <View className="mt-1 flex-row justify-between border-t border-green-100 pt-2">
        <Text className="font-display-semibold text-green-800">Total à payer</Text>
        <Text className="font-display text-lg text-brand">{fcfa(choice.amountDue)}</Text>
      </View>
    </View>
  );
}
