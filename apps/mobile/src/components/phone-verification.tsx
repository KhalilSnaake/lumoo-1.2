import { useState } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";
import { BadgeCheck, MessageCircle, ShieldCheck } from "lucide-react-native";
import type { PhoneVerificationStatus, usePhoneVerification } from "@lumoo/core";

/** Ce dont la boîte a besoin : fourni par `usePhoneCode` ou `usePhoneVerification` (@lumoo/core). */
export interface PhoneCodeState {
  status: PhoneVerificationStatus;
  error: string | null;
  cooldown: number;
  sendCode: () => Promise<void>;
  verify: (code: string) => Promise<void>;
}

/**
 * Envoi d'un code à 6 chiffres sur WhatsApp puis saisie du code (remplissage automatique permis).
 * Bouton d'envoi au vert WhatsApp (#25D366), texte foncé pour le contraste.
 */
export function PhoneCodeBox({
  code: state,
  phoneReady,
  title = "Vérifie ton numéro",
  description = "Nous t'envoyons un code à 6 chiffres sur WhatsApp, au numéro saisi ci-dessus.",
  verifyLabel = "Vérifier le code",
  verifiedText = "Numéro vérifié",
}: {
  code: PhoneCodeState;
  phoneReady: boolean;
  title?: string;
  description?: string;
  verifyLabel?: string;
  verifiedText?: string;
}) {
  const { status, error, cooldown, sendCode, verify } = state;
  const [code, setCode] = useState("");

  if (status === "verified") {
    return (
      <View accessibilityRole="alert" accessibilityLiveRegion="polite" className="flex-row items-center rounded-2xl border border-green-200 bg-green-50 px-4 py-3">
        <BadgeCheck size={20} color="#15803d" />
        <Text className="ml-2 flex-1 font-body-semibold text-green-800">{verifiedText}</Text>
      </View>
    );
  }

  const sending = status === "sending";
  const verifying = status === "verifying";
  const codeSent = status === "sent" || verifying;

  return (
    <View className="rounded-2xl border border-gray-200 bg-white p-4">
      <View className="flex-row items-center">
        <ShieldCheck size={20} color="#15803d" />
        <Text className="ml-2 flex-1 font-display text-gray-900">{title}</Text>
      </View>
      <Text className="mt-1 font-body text-sm text-gray-600">{description}</Text>

      {codeSent ? (
        <View className="mt-3">
          <Text className="mb-1 ml-1 font-body-semibold text-sm text-gray-700">Code reçu sur WhatsApp</Text>
          <TextInput
            value={code}
            onChangeText={(t) => setCode(t.replace(/\D/g, "").slice(0, 6))}
            placeholder="123456"
            placeholderTextColor="#6B7280"
            keyboardType="number-pad"
            maxLength={6}
            autoFocus
            autoComplete="sms-otp"
            textContentType="oneTimeCode"
            accessibilityLabel="Code reçu sur WhatsApp, 6 chiffres"
            accessibilityHint={error ?? undefined}
            onSubmitEditing={() => code.length === 6 && void verify(code)}
            className={`min-h-12 rounded-2xl border bg-gray-50 px-4 py-3 text-center font-display text-xl tracking-widest text-gray-900 ${error ? "border-red-400" : "border-gray-200"}`}
          />
          {error ? (
            <Text accessibilityRole="alert" accessibilityLiveRegion="assertive" className="mt-2 font-body text-sm text-red-700">
              {error}
            </Text>
          ) : null}
          <Pressable
            onPress={() => void verify(code)}
            disabled={code.length !== 6 || verifying}
            accessibilityRole="button"
            accessibilityState={{ disabled: code.length !== 6 || verifying, busy: verifying }}
            className={`mt-3 h-12 items-center justify-center rounded-2xl bg-brand active:scale-95 active:opacity-80 ${code.length !== 6 || verifying ? "opacity-40" : ""}`}
          >
            {verifying ? <ActivityIndicator color="#ffffff" /> : <Text className="font-display-semibold text-white">{verifyLabel}</Text>}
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
            <Text className={`font-body-semibold ${cooldown > 0 || sending ? "text-gray-500" : "text-green-800"}`}>
              {cooldown > 0 ? `Renvoyer le code (${cooldown} s)` : "Renvoyer le code"}
            </Text>
          </Pressable>
        </View>
      ) : (
        <>
          <Pressable
            onPress={() => void sendCode()}
            disabled={!phoneReady || sending}
            accessibilityRole="button"
            accessibilityState={{ disabled: !phoneReady || sending, busy: sending }}
            className={`mt-3 h-12 flex-row items-center justify-center gap-2 rounded-2xl bg-whatsapp active:scale-95 active:opacity-90 ${!phoneReady || sending ? "opacity-40" : ""}`}
          >
            {sending ? <ActivityIndicator color="#111827" /> : <MessageCircle size={18} color="#111827" />}
            <Text className="font-display-semibold text-gray-900">Recevoir le code sur WhatsApp</Text>
          </Pressable>
          {error ? (
            <Text accessibilityRole="alert" accessibilityLiveRegion="assertive" className="mt-2 font-body text-sm text-red-700">
              {error}
            </Text>
          ) : null}
        </>
      )}
    </View>
  );
}

type Verification = ReturnType<typeof usePhoneVerification>;

/**
 * Étape « vérifier mon numéro » du passage de commande. Toujours affichée sans compte (commander
 * exige une connexion) : le code connecte le client (compte lié à son numéro). Connecté : seulement
 * si l'API l'exige. Après le bon code, elle reste affichée : « Numéro vérifié — tu es connecté ».
 */
export function PhoneVerificationBox({ verification, phoneReady }: { verification: Verification; phoneReady: boolean }) {
  if (!verification.required) return null;

  return (
    <PhoneCodeBox
      code={verification}
      phoneReady={phoneReady}
      description={
        verification.willSignIn
          ? "Obligatoire pour commander : nous t'envoyons un code à 6 chiffres sur WhatsApp. Ton numéro devient ton compte Lumoo, pour suivre tes commandes."
          : "Nous t'envoyons un code à 6 chiffres sur WhatsApp, au numéro saisi ci-dessus."
      }
      verifyLabel={verification.willSignIn ? "Vérifier et continuer" : "Vérifier le code"}
      verifiedText={verification.signedIn ? "Numéro vérifié — tu es connecté" : "Numéro vérifié"}
    />
  );
}
