import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { BadgeCheck, RefreshCw } from "lucide-react-native";
import { useAuth, usePhoneCode, formatMaliPhone } from "@lumoo/core";
import { MaliPhoneInput } from "./MaliPhoneInput";
import { PhoneCodeBox } from "./phone-verification";

const CARD_SHADOW = {
  shadowColor: "#0F172A",
  shadowOpacity: 0.06,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 6 },
  elevation: 3,
} as const;

/**
 * Profil : vérifier son numéro (ou en changer) par code WhatsApp. Un numéro vérifié permet de se
 * connecter par code ou par numéro + mot de passe ; les commandes passées sans compte avec ce numéro
 * sont rattachées au compte.
 */
export function OwnPhoneVerification() {
  const { user, verifyOwnPhone } = useAuth();
  const [changing, setChanging] = useState(false);
  const [phone, setPhone] = useState(user?.phoneVerified ? "" : (user?.phone ?? ""));
  const [done, setDone] = useState<string | null>(null);

  const submit = useCallback(
    async (normalized: string, code: string) => {
      await verifyOwnPhone(normalized, code);
      setChanging(false);
      setPhone("");
      setDone("Numéro vérifié. Tes commandes passées avec ce numéro sont dans ton compte.");
      return true as const;
    },
    [verifyOwnPhone],
  );
  const phoneCode = usePhoneCode(phone, submit);

  if (!user) return null;

  if (user.phoneVerified && !changing) {
    return (
      <View className="mt-4 rounded-3xl bg-white p-5" style={CARD_SHADOW}>
        <View className="flex-row items-center">
          <BadgeCheck size={20} color="#15803d" />
          <Text className="ml-2 flex-1 font-display text-base text-gray-900">Numéro vérifié</Text>
        </View>
        <Text className="mt-1 font-body text-sm text-gray-700">
          {done ?? `Connecte-toi avec ${formatMaliPhone(user.phone)} et un code WhatsApp.`}
        </Text>
        <Pressable
          onPress={() => { setDone(null); setChanging(true); }}
          accessibilityRole="button"
          className="mt-2 min-h-11 flex-row items-center gap-2 self-start rounded-xl px-1 active:opacity-70"
        >
          <RefreshCw size={18} color="#15803d" />
          <Text className="font-body-semibold text-green-800">Changer de numéro</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View className="mt-4 gap-3 rounded-3xl bg-white p-5" style={CARD_SHADOW}>
      <Text className="font-display text-base text-gray-900">{changing ? "Nouveau numéro" : "Vérifie ton numéro"}</Text>
      <Text className="font-body text-sm text-gray-700">
        Pour te connecter avec ton numéro et retrouver les commandes passées sans compte.
      </Text>
      <MaliPhoneInput value={phone} onChange={setPhone} label="Numéro de téléphone (WhatsApp)" />
      <PhoneCodeBox
        code={phoneCode}
        phoneReady={phone.replace(/\D/g, "").length >= 11}
        title="Code de vérification"
        description="Nous t'envoyons un code à 6 chiffres sur WhatsApp."
        verifyLabel="Vérifier mon numéro"
      />
      {changing ? (
        <Pressable
          onPress={() => { setChanging(false); setPhone(""); }}
          accessibilityRole="button"
          className="min-h-11 items-center justify-center rounded-2xl bg-gray-100 active:opacity-80"
        >
          <Text className="font-body-semibold text-gray-700">Annuler</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
