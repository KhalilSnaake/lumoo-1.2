import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Check, MapPin, Plus } from "lucide-react-native";
import type { SavedAddress } from "@lumoo/core";
import { CityPicker } from "@/components/CityPicker";

/** Étiquettes proposées en un tap (mêmes que sur le site et dans le carnet d'adresses). */
const LABEL_SUGGESTIONS = ["Maison", "Bureau", "Famille"];

/** Les clés gps_* ne sont présentes que si la position change (choix d'une adresse enregistrée). */
export interface PickedAddress {
  address: string;
  city: string;
  gps_lat?: number;
  gps_lng?: number;
  /** Quartier de l'adresse enregistrée (présent seulement au choix d'une adresse du carnet). */
  districtId?: number | null;
}

interface Props {
  /** Carnet du client connecté (adresse par défaut en premier). Vide : saisie libre seulement. */
  addresses: SavedAddress[];
  address: string;
  city: string;
  /** false : la ville n'est pas demandée (déduite du quartier de livraison). */
  showCity?: boolean;
  /** Choix du quartier, affiché sous l'adresse quand le client en saisit une nouvelle. */
  districtField?: ReactNode;
  onChange: (picked: PickedAddress) => void;
  /** « Enregistrer cette adresse » : coché par défaut pour une nouvelle adresse. */
  save: boolean;
  onSaveChange: (save: boolean) => void;
  label: string;
  onLabelChange: (label: string) => void;
  /** Sélection reprise (retour sur l'écran de commande) : rien n'est réappliqué, le quartier choisi reste. */
  initialSelected?: string | null;
  onSelectedChange?: (selected: string | null) => void;
}

/**
 * Choix de l'adresse de livraison à la commande : une des adresses enregistrées (cartes radio),
 * ou une nouvelle adresse, que le client peut ajouter à son carnet. Même logique que le site.
 */
export function DeliveryAddressPicker({
  addresses, address, city, showCity = true, districtField, onChange, save, onSaveChange, label, onLabelChange, initialSelected = null, onSelectedChange,
}: Props) {
  const [selected, setSelected] = useState<string | null>(initialSelected);
  const selectedChangeRef = useRef(onSelectedChange);
  selectedChangeRef.current = onSelectedChange;
  useEffect(() => { selectedChangeRef.current?.(selected); }, [selected]);
  const newAddressRef = useRef<TextInput>(null);
  const hasSaved = addresses.length > 0;

  // Carnet chargé : l'adresse par défaut est choisie, sauf si le client a déjà commencé à écrire
  // une autre adresse (ou si l'adresse pré-remplie correspond à une adresse enregistrée).
  useEffect(() => {
    if (selected !== null && selected !== "new") {
      if (!addresses.some((a) => a.id === selected)) setSelected(null);
      return;
    }
    if (!hasSaved) {
      if (selected === null) setSelected("new");
      return;
    }
    const typed = address.trim();
    const match = addresses.find((a) => a.address.trim() === typed && (!city || a.city === city));
    if (selected === null || (selected === "new" && (!typed || match))) {
      const pick = match ?? (typed ? null : addresses[0]);
      if (pick) choose(pick);
      else setSelected("new");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addresses]);

  function choose(a: SavedAddress) {
    setSelected(a.id);
    onChange({ address: a.address, city: a.city, gps_lat: a.gps_lat ?? undefined, gps_lng: a.gps_lng ?? undefined, districtId: a.deliveryDistrictId ?? null });
  }

  function chooseNew() {
    if (selected !== "new") onChange({ address: "", city: "", gps_lat: undefined, gps_lng: undefined, districtId: null });
    setSelected("new");
    setTimeout(() => newAddressRef.current?.focus(), 50);
  }

  const showNewFields = !hasSaved || selected === "new";

  return (
    <View className="gap-3">
      {hasSaved ? (
        <View accessibilityRole="radiogroup" accessibilityLabel="Adresse de livraison">
          <Text className="mb-2 ml-1 font-body-semibold text-xs text-muted">Adresse de livraison *</Text>
          <View className="gap-2">
            {addresses.map((a) => {
              const on = selected === a.id;
              const hasGps = a.gps_lat != null && a.gps_lng != null;
              return (
                <Pressable
                  key={a.id}
                  onPress={() => choose(a)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={`${a.label || "Adresse"}${a.isDefault ? ", par défaut" : ""} : ${a.address}, ${a.city}${hasGps ? ", position GPS enregistrée" : ""}`}
                  className={`min-h-12 flex-row items-start gap-3 rounded-2xl border-2 p-3 active:opacity-80 ${on ? "border-brand bg-green-50" : "border-gray-200 bg-white"}`}
                >
                  <View className={`mt-0.5 h-6 w-6 items-center justify-center rounded-full border-2 ${on ? "border-brand bg-brand" : "border-gray-400 bg-white"}`}>
                    {on ? <Check size={14} color="#ffffff" strokeWidth={3} /> : null}
                  </View>
                  <View className="flex-1">
                    <View className="flex-row flex-wrap items-center gap-2">
                      <Text className="font-display-semibold text-base text-gray-900">{a.label || "Adresse"}</Text>
                      {a.isDefault ? (
                        <View className="rounded-full bg-green-100 px-2 py-0.5">
                          <Text className="text-xs font-bold text-green-800">Par défaut</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text className="mt-0.5 font-body text-sm text-gray-700">{a.address}</Text>
                    <View className="flex-row flex-wrap items-center gap-1">
                      <Text className="font-body text-sm text-gray-600">{a.city}</Text>
                      {hasGps ? (
                        <>
                          <Text className="font-body text-sm text-gray-600">·</Text>
                          <MapPin size={14} color="#166534" />
                          <Text className="font-body text-sm text-green-800">position GPS</Text>
                        </>
                      ) : null}
                    </View>
                  </View>
                </Pressable>
              );
            })}
            <Pressable
              onPress={chooseNew}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected === "new" }}
              className={`min-h-12 flex-row items-center gap-3 rounded-2xl border-2 border-dashed p-3 active:opacity-80 ${selected === "new" ? "border-brand bg-green-50" : "border-gray-300 bg-white"}`}
            >
              <Plus size={20} color="#166534" />
              <Text className="font-display-semibold text-green-800">Livrer à une nouvelle adresse</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {showNewFields ? (
        <View className={hasSaved ? "gap-3 rounded-2xl border border-gray-200 bg-white p-3" : "gap-3"}>
          <View>
            <Text className="mb-1 ml-1 font-body-semibold text-xs text-muted">{hasSaved ? "Nouvelle adresse *" : "Adresse de livraison *"}</Text>
            <TextInput
              ref={newAddressRef}
              value={address}
              onChangeText={(t) => onChange({ address: t, city })}
              placeholder={showCity ? "Ex : Badalabougou, près de la pharmacie…" : "Ex : rue 12, près de la pharmacie…"}
              placeholderTextColor="#6B7280"
              accessibilityLabel={hasSaved ? "Nouvelle adresse" : "Adresse de livraison"}
              autoComplete="street-address"
              maxLength={500}
              multiline
              style={{ textAlignVertical: "top" }}
              className="min-h-20 rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 font-body text-base text-gray-900"
            />
          </View>
          {districtField}
          {showCity ? (
            <View>
              <Text className="mb-1 ml-1 font-body-semibold text-xs text-muted">Ville *</Text>
              <CityPicker value={city} onChange={(c) => onChange({ address, city: c })} />
            </View>
          ) : null}

          <View className="rounded-2xl bg-gray-50 p-3">
            <Pressable
              onPress={() => onSaveChange(!save)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: save }}
              className="min-h-11 flex-row items-center gap-3"
            >
              <View className={`h-6 w-6 items-center justify-center rounded-md border-2 ${save ? "border-brand bg-brand" : "border-gray-400 bg-white"}`}>
                {save ? <Check size={14} color="#ffffff" strokeWidth={3} /> : null}
              </View>
              <Text className="flex-1 font-body-semibold text-sm text-gray-800">Enregistrer cette adresse dans mes adresses</Text>
            </Pressable>
            {save ? (
              <View className="mt-2">
                <Text className="mb-1 ml-1 font-body-semibold text-xs text-muted">Nom de l'adresse (facultatif)</Text>
                <View className="mb-2 flex-row flex-wrap gap-2" accessibilityRole="radiogroup" accessibilityLabel="Noms proposés">
                  {LABEL_SUGGESTIONS.map((s) => {
                    const on = label === s;
                    return (
                      <Pressable
                        key={s}
                        onPress={() => onLabelChange(s)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: on }}
                        className={`min-h-11 items-center justify-center rounded-full border px-4 active:scale-95 ${on ? "border-brand bg-brand" : "border-gray-300 bg-white"}`}
                      >
                        <Text className={`font-body-semibold text-sm ${on ? "text-white" : "text-gray-800"}`}>{s}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <TextInput
                  value={label}
                  onChangeText={onLabelChange}
                  maxLength={40}
                  placeholder="Ex : Chez maman"
                  placeholderTextColor="#6B7280"
                  accessibilityLabel="Nom de l'adresse (facultatif)"
                  className="min-h-12 rounded-2xl border border-gray-200 bg-white px-4 py-3 font-body text-base text-gray-900"
                />
              </View>
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}
