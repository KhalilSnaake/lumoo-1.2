import { useState } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";
import { BadgeCheck } from "lucide-react-native";
import type { usePhoneVerification } from "@lumoo/core";

type Verification = ReturnType<typeof usePhoneVerification>;

// Étape « vérifier mon numéro » : visible seulement si l'API l'exige (PHONE_VERIFICATION_REQUIRED).
// Le code à 6 chiffres arrive par WhatsApp.
export function PhoneVerificationBox({ verification, phoneReady }: { verification: Verification; phoneReady: boolean }) {
  const { required, status, error, cooldown, sendCode, verify } = verification;
  const [code, setCode] = useState("");

  if (!required) return null;

  if (status === "verified") {
    return (
      <View accessibilityRole="alert" className="flex-row items-center rounded-2xl border border-green-200 bg-green-50 px-4 py-3">
        <BadgeCheck size={20} color="#15803d" />
        <Text className="ml-2 flex-1 font-body-semibold text-green-800">Numéro vérifié</Text>
      </View>
    );
  }

  const sending = status === "sending";
  const verifying = status === "verifying";
  const codeSent = status === "sent" || verifying;

  return (
    <View className="rounded-2xl border border-gray-200 bg-white p-4">
      <Text className="font-display text-gray-900">Vérifie ton numéro</Text>
      <Text className="mt-1 font-body text-sm text-gray-600">
        Nous t&apos;envoyons un code à 6 chiffres sur WhatsApp, au numéro saisi ci-dessus.
      </Text>

      {codeSent ? (
        <View className="mt-3">
          <Text className="mb-1 ml-1 font-body-semibold text-xs text-muted">Code reçu par WhatsApp</Text>
          <TextInput
            value={code}
            onChangeText={(t) => setCode(t.replace(/\D/g, "").slice(0, 6))}
            placeholder="123456"
            placeholderTextColor="#9CA3AF"
            keyboardType="number-pad"
            maxLength={6}
            autoComplete="sms-otp"
            textContentType="oneTimeCode"
            accessibilityLabel="Code de vérification à 6 chiffres"
            className="min-h-12 rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 text-center font-display text-xl tracking-widest text-gray-900"
          />
          <Pressable
            onPress={() => verify(code)}
            disabled={code.length !== 6 || verifying}
            accessibilityRole="button"
            className={`mt-3 h-12 items-center justify-center rounded-2xl bg-brand active:opacity-80 ${code.length !== 6 || verifying ? "opacity-40" : ""}`}
          >
            {verifying ? <ActivityIndicator color="#ffffff" /> : <Text className="font-display-semibold text-white">Vérifier le code</Text>}
          </Pressable>
          <Pressable
            onPress={() => {
              setCode("");
              void sendCode();
            }}
            disabled={cooldown > 0 || sending}
            accessibilityRole="button"
            className="mt-2 min-h-11 items-center justify-center"
          >
            <Text className={`font-body-semibold ${cooldown > 0 || sending ? "text-gray-400" : "text-brand"}`}>
              {cooldown > 0 ? `Renvoyer le code (${cooldown} s)` : "Renvoyer le code"}
            </Text>
          </Pressable>
        </View>
      ) : (
        <Pressable
          onPress={() => void sendCode()}
          disabled={!phoneReady || sending}
          accessibilityRole="button"
          className={`mt-3 h-12 items-center justify-center rounded-2xl bg-brand active:opacity-80 ${!phoneReady || sending ? "opacity-40" : ""}`}
        >
          {sending ? <ActivityIndicator color="#ffffff" /> : <Text className="font-display-semibold text-white">Recevoir le code par WhatsApp</Text>}
        </Pressable>
      )}

      {error ? (
        <Text accessibilityRole="alert" className="mt-2 font-body text-sm text-red-600">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
