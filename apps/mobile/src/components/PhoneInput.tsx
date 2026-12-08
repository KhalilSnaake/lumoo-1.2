import { useEffect, useState } from "react";
import { FlatList, Modal, Pressable, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, ChevronDown, X } from "lucide-react-native";
import { MALI, PHONE_COUNTRIES, countryFlag, groupDigits, parsePhone, type PhoneCountry } from "@lumoo/core";

export interface PhoneInputProps {
  /** « +223 70112233 » (forme renvoyée par onChange), « +22370112233 » (forme de l'API) ou vide. */
  value: string;
  onChange: (value: string) => void;
  label?: string;
  placeholder?: string;
  /** Champ en erreur : bordure rouge ; le message (affiché par l'écran sous le champ) est lu avec le champ. */
  invalid?: boolean;
  errorMessage?: string;
  inputRef?: { current: TextInput | null };
  /**
   * Choix du pays par l'indicatif (par défaut). false : Mali seulement, pour les numéros qui doivent
   * être maliens (mobile money).
   */
  international?: boolean;
}

const ROW_HEIGHT = 56;

/**
 * Numéro de téléphone, comme sur le site : pays choisi à l'indicatif (Mali par défaut), chiffres
 * groupés pendant la frappe. Coller un numéro qui commence par « + » ou « 00 » choisit le pays tout seul.
 */
export function PhoneInput({
  value,
  onChange,
  label,
  placeholder,
  invalid = false,
  errorMessage,
  inputRef,
  international = true,
}: PhoneInputProps) {
  const parsed = parsePhone(value);
  const [country, setCountry] = useState<PhoneCountry>(() => (international && parsed?.country) || MALI);
  const [pickerOpen, setPickerOpen] = useState(false);

  // Numéro chargé après coup (profil, commande) : le pays suit.
  const parsedCountry = international ? parsed?.country : null;
  useEffect(() => {
    if (parsedCountry) setCountry(parsedCountry);
  }, [parsedCountry]);

  const national = (parsed ? parsed.national : value.replace(/\D/g, "")).slice(0, country.max);
  const shownPlaceholder =
    placeholder ?? (country.iso === MALI.iso ? "84 00 72 00" : groupDigits("0".repeat(country.min), country));

  const emit = (c: PhoneCountry, digits: string) => onChange(digits ? `+${c.dial} ${digits}` : "");

  const handleChange = (text: string) => {
    // Numéro collé avec son indicatif : on prend le pays du numéro.
    if (/^\s*(\+|00)/.test(text)) {
      const pasted = parsePhone(text);
      const pastedCountry = pasted?.country;
      if (pasted && pastedCountry && (international || pastedCountry.iso === MALI.iso)) {
        setCountry(pastedCountry);
        emit(pastedCountry, pasted.national.slice(0, pastedCountry.max));
        return;
      }
    }
    emit(country, text.replace(/\D/g, "").slice(0, country.max));
  };

  const chooseCountry = (next: PhoneCountry) => {
    setPickerOpen(false);
    setCountry(next);
    emit(next, national.slice(0, next.max));
    setTimeout(() => inputRef?.current?.focus(), 250);
  };

  return (
    <View>
      {label ? <Text className="mb-1 ml-1 font-body-semibold text-sm text-gray-700">{label}</Text> : null}
      <View className={`min-h-12 flex-row items-center rounded-2xl border bg-gray-50 ${invalid ? "border-red-600" : "border-gray-200"}`}>
        {international ? (
          <Pressable
            onPress={() => setPickerOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={`Pays : ${country.name}, indicatif +${country.dial}. Changer de pays`}
            className="min-h-12 flex-row items-center gap-1.5 rounded-l-2xl border-r border-gray-200 pl-3 pr-2 active:bg-gray-100"
          >
            <Text className="text-xl">{countryFlag(country.iso)}</Text>
            <Text className="font-display text-sm text-gray-700">+{country.dial}</Text>
            <ChevronDown size={16} color="#4B5563" />
          </Pressable>
        ) : (
          <View className="flex-row items-center gap-1.5 border-r border-gray-200 pl-3 pr-2.5">
            <Text className="text-xl">{countryFlag(MALI.iso)}</Text>
            <Text className="font-display text-sm text-gray-700">+223</Text>
          </View>
        )}
        <TextInput
          ref={inputRef}
          value={groupDigits(national, country)}
          onChangeText={handleChange}
          placeholder={shownPlaceholder}
          placeholderTextColor="#6B7280"
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          accessibilityLabel={label ?? "Téléphone"}
          accessibilityHint={invalid ? errorMessage : undefined}
          className="flex-1 py-3 pl-3 pr-2 font-body-semibold text-base text-gray-900"
        />
        {/* Nombre de chiffres attendus pour ce pays (repère visuel). */}
        <Text importantForAccessibility="no" accessibilityElementsHidden className="pr-3 font-body-semibold text-xs text-gray-600">
          {national.length}/{country.max}
        </Text>
      </View>

      {international ? (
        <CountryPickerModal visible={pickerOpen} selected={country} onSelect={chooseCountry} onClose={() => setPickerOpen(false)} />
      ) : null}
    </View>
  );
}

function CountryPickerModal({
  visible,
  selected,
  onSelect,
  onClose,
}: {
  visible: boolean;
  selected: PhoneCountry;
  onSelect: (c: PhoneCountry) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const selectedIndex = Math.max(0, PHONE_COUNTRIES.findIndex((c) => c.iso === selected.iso));
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/50">
        <Pressable className="flex-1" onPress={onClose} accessibilityLabel="Fermer la liste des pays" />
        <View className="max-h-[75%] rounded-t-3xl bg-white" style={{ paddingBottom: insets.bottom + 8 }}>
          <View className="flex-row items-center justify-between border-b border-gray-100 py-2 pl-5 pr-2">
            <Text accessibilityRole="header" className="font-display text-lg text-gray-900">Choisir le pays</Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Fermer"
              className="h-11 w-11 items-center justify-center rounded-full active:bg-gray-100"
            >
              <X size={22} color="#374151" />
            </Pressable>
          </View>
          <FlatList
            data={PHONE_COUNTRIES}
            keyExtractor={(c) => c.iso}
            initialScrollIndex={selectedIndex > 4 ? selectedIndex - 2 : 0}
            getItemLayout={(_, index) => ({ length: ROW_HEIGHT, offset: ROW_HEIGHT * index, index })}
            renderItem={({ item }) => {
              const on = item.iso === selected.iso;
              return (
                <Pressable
                  onPress={() => onSelect(item)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={`${item.name}, +${item.dial}`}
                  style={{ height: ROW_HEIGHT }}
                  className={`flex-row items-center gap-3 px-5 active:bg-gray-100 ${on ? "bg-green-50" : ""}`}
                >
                  <Text className="text-2xl">{countryFlag(item.iso)}</Text>
                  <Text className={`flex-1 font-body text-base ${on ? "font-body-semibold text-green-800" : "text-gray-900"}`}>{item.name}</Text>
                  <Text className="font-body-semibold text-sm text-gray-600">+{item.dial}</Text>
                  {on ? <Check size={20} color="#15803d" /> : <View style={{ width: 20 }} />}
                </Pressable>
              );
            }}
          />
        </View>
      </View>
    </Modal>
  );
}
