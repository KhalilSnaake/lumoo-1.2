import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, ActivityIndicator, Linking, Pressable, Text, TextInput, View } from "react-native";
import { CircleAlert, MapPin, Pencil, Plus, Star, Trash2, X } from "lucide-react-native";
import { ApiError, MAX_SAVED_ADDRESSES, apiGetDeliveryOptions, districtCity, errorMessage, useAuth, type DeliveryDistrictOption, type SavedAddress } from "@lumoo/core";
import { CITIES, CityPicker } from "@/components/CityPicker";
import { DistrictPicker } from "@/components/delivery-choice";
import { LocationPicker } from "@/components/LocationPicker";
import { useToast } from "@/context/ToastContext";

/** Étiquettes proposées en un tap (mêmes que sur le site). */
const LABEL_SUGGESTIONS = ["Maison", "Bureau", "Famille"];

const CARD_SHADOW = {
  shadowColor: "#0F172A",
  shadowOpacity: 0.06,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 6 },
  elevation: 3,
} as const;

type Field = "label" | "address" | "city" | "district" | "gps" | "form";
type Errors = Partial<Record<Field, string>>;

interface Draft {
  label: string;
  address: string;
  city: string;
  lat: number | null;
  lng: number | null;
  districtId: number | null;
  isDefault: boolean;
}

const EMPTY: Draft = { label: "", address: "", city: "", lat: null, lng: null, districtId: null, isDefault: false };

function errorsFrom(err: unknown): Errors {
  const errors: Errors = {};
  if (err instanceof ApiError) {
    const map: Record<string, Field> = { label: "label", address: "address", city: "city", delivery_district_id: "district", gps_lat: "gps", gps_lng: "gps" };
    for (const [key, messages] of Object.entries(err.fieldErrors)) {
      const f = map[key];
      if (f && messages?.[0] && !errors[f]) errors[f] = messages[0];
    }
  }
  if (Object.keys(errors).length === 0) errors.form = errorMessage(err, "L'adresse n'a pas pu être enregistrée. Réessaie.");
  return errors;
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <View className="ml-1 mt-1.5 flex-row items-start gap-1.5" accessibilityLiveRegion="polite">
      <CircleAlert size={16} color="#b91c1c" style={{ marginTop: 2 }} />
      <Text className="flex-1 font-body-semibold text-sm text-red-700">{message}</Text>
    </View>
  );
}

/**
 * « Mes adresses de livraison » (écran Compte) : plusieurs adresses (Maison, Bureau…), une par
 * défaut, avec position GPS facultative. Même logique que AddressBookSection du site.
 */
export function AddressBook() {
  const { user, saveAddress, deleteAddress, setDefaultAddress } = useAuth();
  const { show } = useToast();
  const addresses = user?.addresses ?? [];
  // null : formulaire fermé ; "new" : ajout ; sinon id de l'adresse modifiée.
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const addressRef = useRef<TextInput>(null);
  // Quartiers livrables (seulement si les zones de livraison sont activées dans la console).
  const [districts, setDistricts] = useState<DeliveryDistrictOption[]>([]);
  useEffect(() => {
    const ctrl = new AbortController();
    apiGetDeliveryOptions(ctrl.signal)
      .then((o) => setDistricts(o.zonesEnabled ? o.districts : []))
      .catch(() => undefined);
    return () => ctrl.abort();
  }, []);
  const districtName = (id?: number | null) => districts.find((d) => d.id === id)?.name;

  if (!user) return null;

  const full = addresses.length >= MAX_SAVED_ADDRESSES;
  const editingDefault = editing !== null && editing !== "new" && !!addresses.find((a) => a.id === editing)?.isDefault;

  const open = (a?: SavedAddress) => {
    setErrors({});
    setConfirmDelete(null);
    if (a) {
      setDraft({ label: a.label, address: a.address, city: a.city, lat: a.gps_lat ?? null, lng: a.gps_lng ?? null, districtId: a.deliveryDistrictId ?? null, isDefault: a.isDefault });
      setEditing(a.id);
    } else {
      setDraft({ ...EMPTY, label: addresses.length === 0 ? "Maison" : "", city: (CITIES as readonly string[]).includes(user.city ?? "") ? user.city ?? "" : "" });
      setEditing("new");
    }
    setTimeout(() => addressRef.current?.focus(), 50);
  };

  const close = () => {
    setEditing(null);
    setErrors({});
  };

  const submit = async () => {
    const local: Errors = {};
    if (draft.address.trim().length < 3) local.address = "Indique l'adresse (quartier, rue, repère…).";
    // Quartiers activés : le quartier est demandé ici (plus à la commande) et la ville s'en déduit.
    const district = districts.find((d) => d.id === draft.districtId);
    const city = district ? districtCity(district) : draft.city;
    if (districts.length > 0) {
      if (!district) local.district = "Choisis le quartier.";
    } else if (!city) local.city = "Choisis la ville.";
    if (Object.keys(local).length) {
      setErrors(local);
      if (local.address) addressRef.current?.focus();
      AccessibilityInfo.announceForAccessibility((local.address ?? local.district ?? local.city) as string);
      return;
    }
    setSaving(true);
    try {
      await saveAddress(
        {
          label: draft.label.trim(),
          address: draft.address.trim(),
          city,
          gps_lat: draft.lat,
          gps_lng: draft.lng,
          deliveryDistrictId: draft.districtId,
          isDefault: draft.isDefault,
        },
        editing === "new" || editing === null ? undefined : editing,
      );
      show(editing === "new" ? "Adresse ajoutée" : "Adresse modifiée");
      close();
    } catch (err) {
      const next = errorsFrom(err);
      setErrors(next);
      const first = next.address ?? next.city ?? next.label ?? next.gps ?? next.form;
      if (first) AccessibilityInfo.announceForAccessibility(first);
    } finally {
      setSaving(false);
    }
  };

  const run = async (id: string, action: () => Promise<unknown>, done: string) => {
    setBusyId(id);
    try {
      await action();
      show(done);
    } catch (err) {
      show(errorMessage(err), "error");
    } finally {
      setBusyId(null);
      setConfirmDelete(null);
    }
  };

  return (
    <>
      <Text className="mb-2 ml-1 mt-8 text-xs font-bold uppercase tracking-wider text-gray-500">
        Mes adresses de livraison
      </Text>
      <View className="rounded-3xl bg-white p-5" style={CARD_SHADOW}>
        <Text className="font-body text-sm text-gray-600">
          Maison, bureau, famille… Choisis-en une au moment de commander.
        </Text>

        {addresses.length === 0 && editing === null ? (
          <View className="mt-4 flex-row items-center gap-3 rounded-2xl border-2 border-dashed border-gray-200 p-4">
            <MapPin size={24} color="#15803d" />
            <Text className="flex-1 font-body text-sm text-gray-700">
              Aucune adresse enregistrée. Ajoutes-en une pour commander plus vite.
            </Text>
          </View>
        ) : null}

        {addresses.map((a) => {
          const name = a.label || "Adresse";
          const busy = busyId !== null;
          return (
            <View
              key={a.id}
              className={`mt-3 rounded-2xl border-2 p-4 ${a.isDefault ? "border-brand bg-green-50" : "border-gray-100 bg-gray-50"}`}
            >
              <View className="flex-row flex-wrap items-center gap-2">
                <Text className="font-display-semibold text-base text-gray-900">{name}</Text>
                {a.isDefault ? (
                  <View className="rounded-full bg-green-100 px-2.5 py-0.5">
                    <Text className="text-xs font-bold text-green-800">Par défaut</Text>
                  </View>
                ) : null}
              </View>
              <Text className="mt-1 font-body text-base text-gray-800">{a.address}</Text>
              <Text className="font-body text-sm text-gray-600">{districtName(a.deliveryDistrictId) ? `${districtName(a.deliveryDistrictId)}, ` : ""}{a.city}</Text>

              {a.gps_lat != null && a.gps_lng != null ? (
                <Pressable
                  onPress={() => Linking.openURL(`https://www.google.com/maps?q=${a.gps_lat},${a.gps_lng}`)}
                  accessibilityRole="link"
                  accessibilityLabel={`Voir ${name} sur la carte`}
                  className="mt-1 min-h-11 flex-row items-center gap-1.5 self-start rounded-xl px-1 active:opacity-70"
                >
                  <MapPin size={16} color="#166534" />
                  <Text className="font-body-semibold text-sm text-green-800">Position GPS · Voir sur la carte</Text>
                </Pressable>
              ) : (
                <Text className="mt-1 font-body text-xs text-gray-500">Sans position GPS</Text>
              )}

              {confirmDelete === a.id ? (
                <View className="mt-3 rounded-2xl bg-red-50 p-3" accessibilityLiveRegion="polite">
                  <Text className="font-body-semibold text-sm text-red-900">Supprimer « {name} » ?</Text>
                  <View className="mt-2 flex-row gap-2">
                    <Pressable
                      onPress={() => setConfirmDelete(null)}
                      accessibilityRole="button"
                      className="h-11 flex-1 items-center justify-center rounded-xl bg-white active:opacity-80"
                    >
                      <Text className="font-body-semibold text-gray-800">Annuler</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => run(a.id, () => deleteAddress(a.id), "Adresse supprimée")}
                      disabled={busyId === a.id}
                      accessibilityRole="button"
                      accessibilityState={{ disabled: busyId === a.id, busy: busyId === a.id }}
                      className="h-11 flex-1 items-center justify-center rounded-xl bg-red-600 active:opacity-80"
                    >
                      {busyId === a.id ? <ActivityIndicator color="#ffffff" /> : <Text className="font-body-semibold text-white">Oui, supprimer</Text>}
                    </Pressable>
                  </View>
                </View>
              ) : (
                <View className="mt-2 flex-row flex-wrap gap-1">
                  <Pressable
                    onPress={() => open(a)}
                    disabled={busy || editing !== null}
                    accessibilityRole="button"
                    accessibilityLabel={`Modifier ${name}`}
                    className={`min-h-11 flex-row items-center gap-1.5 rounded-xl px-3 active:bg-white ${busy || editing !== null ? "opacity-50" : ""}`}
                  >
                    <Pencil size={16} color="#1f2937" />
                    <Text className="font-body-semibold text-sm text-gray-800">Modifier</Text>
                  </Pressable>
                  {!a.isDefault ? (
                    <Pressable
                      onPress={() => run(a.id, () => setDefaultAddress(a.id), "Adresse par défaut changée")}
                      disabled={busy}
                      accessibilityRole="button"
                      accessibilityLabel={`Utiliser ${name} par défaut`}
                      className={`min-h-11 flex-row items-center gap-1.5 rounded-xl px-3 active:bg-white ${busy ? "opacity-50" : ""}`}
                    >
                      {busyId === a.id ? <ActivityIndicator color="#166534" /> : <Star size={16} color="#166534" />}
                      <Text className="font-body-semibold text-sm text-green-800">Par défaut</Text>
                    </Pressable>
                  ) : null}
                  <Pressable
                    onPress={() => setConfirmDelete(a.id)}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityLabel={`Supprimer ${name}`}
                    className={`min-h-11 flex-row items-center gap-1.5 rounded-xl px-3 active:bg-white ${busy ? "opacity-50" : ""}`}
                  >
                    <Trash2 size={16} color="#b91c1c" />
                    <Text className="font-body-semibold text-sm text-red-700">Supprimer</Text>
                  </Pressable>
                </View>
              )}
            </View>
          );
        })}

        {editing !== null ? (
          <View className="mt-4 rounded-2xl border border-green-100 bg-white p-4">
            <View className="mb-3 flex-row items-center justify-between">
              <Text className="font-display text-base text-gray-900">
                {editing === "new" ? "Nouvelle adresse" : "Modifier l'adresse"}
              </Text>
              <Pressable
                onPress={close}
                disabled={saving}
                accessibilityRole="button"
                accessibilityLabel="Fermer le formulaire d'adresse"
                className="h-11 w-11 items-center justify-center rounded-full active:bg-gray-100"
              >
                <X size={20} color="#4b5563" />
              </Pressable>
            </View>

            <Text className="mb-1 ml-1 font-body-semibold text-xs text-gray-600">Nom de l'adresse (facultatif)</Text>
            <View className="mb-2 flex-row flex-wrap gap-2" accessibilityRole="radiogroup" accessibilityLabel="Noms proposés">
              {LABEL_SUGGESTIONS.map((s) => {
                const on = draft.label === s;
                return (
                  <Pressable
                    key={s}
                    onPress={() => setDraft((d) => ({ ...d, label: s }))}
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
              value={draft.label}
              onChangeText={(t) => setDraft((d) => ({ ...d, label: t }))}
              maxLength={40}
              placeholder="Ex : Chez maman"
              placeholderTextColor="#6B7280"
              accessibilityLabel="Nom de l'adresse (facultatif)"
              accessibilityHint={errors.label}
              className={`min-h-12 rounded-2xl border ${errors.label ? "border-red-600" : "border-gray-200"} bg-gray-50 px-4 py-3 font-body text-base text-gray-900`}
            />
            <FieldError message={errors.label} />

            <Text className="mb-1 ml-1 mt-3 font-body-semibold text-xs text-gray-600">Adresse *</Text>
            <TextInput
              ref={addressRef}
              value={draft.address}
              onChangeText={(t) => {
                setDraft((d) => ({ ...d, address: t }));
                if (errors.address) setErrors((x) => ({ ...x, address: undefined }));
              }}
              maxLength={500}
              multiline
              placeholder="Ex : Badalabougou, rue 12, près de la pharmacie"
              placeholderTextColor="#6B7280"
              autoComplete="street-address"
              accessibilityLabel="Adresse, obligatoire"
              accessibilityHint={errors.address}
              style={{ textAlignVertical: "top" }}
              className={`min-h-20 rounded-2xl border ${errors.address ? "border-red-600" : "border-gray-200"} bg-gray-50 px-4 py-3 font-body text-base text-gray-900`}
            />
            <FieldError message={errors.address} />

            {districts.length === 0 ? (
              <>
                <Text className="mb-1 ml-1 mt-3 font-body-semibold text-xs text-gray-600">Ville *</Text>
                <CityPicker
                  value={draft.city}
                  onChange={(c) => {
                    setDraft((d) => ({ ...d, city: c }));
                    if (errors.city) setErrors((x) => ({ ...x, city: undefined }));
                  }}
                />
                <FieldError message={errors.city} />
              </>
            ) : null}

            {districts.length > 0 ? (
              <>
                <Text className="mb-1 ml-1 mt-3 font-body-semibold text-xs text-gray-600">Quartier *</Text>
                <DistrictPicker
                  districts={districts}
                  value={districts.find((d) => d.id === draft.districtId)}
                  onChange={(id) => {
                    setDraft((d) => ({ ...d, districtId: id }));
                    if (errors.district) setErrors((x) => ({ ...x, district: undefined }));
                  }}
                />
                <Text className="ml-1 mt-1 font-body text-xs text-gray-600">Il fixe le prix de la livraison. On ne te le redemandera pas à la commande.</Text>
                <FieldError message={errors.district} />
              </>
            ) : null}

            <View className="mt-3 rounded-2xl bg-green-50 p-3">
              <Text className="mb-2 font-body-semibold text-sm text-gray-800">Position GPS (facultatif)</Text>
              <Text className="mb-2 font-body text-xs text-gray-600">
                Fais-le sur place : le livreur trouvera l'adresse plus facilement.
              </Text>
              <LocationPicker
                lat={draft.lat ?? undefined}
                lng={draft.lng ?? undefined}
                onChange={(lat, lng) => {
                  setDraft((d) => ({ ...d, lat, lng }));
                  if (errors.gps) setErrors((x) => ({ ...x, gps: undefined }));
                }}
              />
              {draft.lat != null && draft.lng != null ? (
                <Pressable
                  onPress={() => setDraft((d) => ({ ...d, lat: null, lng: null }))}
                  accessibilityRole="button"
                  className="mt-1 min-h-11 items-center justify-center rounded-xl active:bg-white"
                >
                  <Text className="font-body-semibold text-sm text-red-700">Retirer la position</Text>
                </Pressable>
              ) : null}
              <FieldError message={errors.gps} />
            </View>

            {!editingDefault && addresses.length > 0 ? (
              <Pressable
                onPress={() => setDraft((d) => ({ ...d, isDefault: !d.isDefault }))}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: draft.isDefault }}
                className="mt-3 min-h-11 flex-row items-center gap-3"
              >
                <View className={`h-6 w-6 items-center justify-center rounded-md border-2 ${draft.isDefault ? "border-brand bg-brand" : "border-gray-400 bg-white"}`}>
                  {draft.isDefault ? <Star size={14} color="#ffffff" fill="#ffffff" /> : null}
                </View>
                <Text className="flex-1 font-body-semibold text-sm text-gray-800">Utiliser comme adresse par défaut</Text>
              </Pressable>
            ) : null}

            {errors.form ? (
              <View className="mt-3 flex-row items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-3" accessibilityLiveRegion="polite">
                <CircleAlert size={20} color="#991b1b" />
                <Text className="flex-1 font-body-semibold text-sm text-red-800">{errors.form}</Text>
              </View>
            ) : null}

            <View className="mt-4 flex-row gap-3">
              <Pressable
                onPress={close}
                disabled={saving}
                accessibilityRole="button"
                className="h-12 flex-1 items-center justify-center rounded-2xl bg-gray-100 active:opacity-80"
              >
                <Text className="font-body-semibold text-gray-700">Annuler</Text>
              </Pressable>
              <Pressable
                onPress={submit}
                disabled={saving}
                accessibilityRole="button"
                accessibilityState={{ disabled: saving, busy: saving }}
                className={`h-12 flex-1 items-center justify-center rounded-2xl bg-brand active:opacity-80 ${saving ? "opacity-50" : ""}`}
              >
                {saving ? <ActivityIndicator color="#ffffff" /> : <Text className="font-display-semibold text-white">Enregistrer</Text>}
              </Pressable>
            </View>
          </View>
        ) : (
          <>
            <Pressable
              onPress={() => open()}
              disabled={full}
              accessibilityRole="button"
              accessibilityState={{ disabled: full }}
              className={`mt-4 h-12 flex-row items-center justify-center gap-2 rounded-2xl bg-brand active:scale-95 ${full ? "opacity-50" : ""}`}
            >
              <Plus size={20} color="#ffffff" />
              <Text className="font-display-semibold text-white">Ajouter une adresse</Text>
            </Pressable>
            {full ? (
              <Text className="mt-2 text-center font-body text-sm text-gray-600">
                Tu as atteint {MAX_SAVED_ADDRESSES} adresses : supprimes-en une pour en ajouter une autre.
              </Text>
            ) : null}
          </>
        )}
      </View>
    </>
  );
}
