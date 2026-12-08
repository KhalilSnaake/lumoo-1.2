import { useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, Text, TextInput, View } from "react-native";
import { errorMessage, needsClientName, useAuth } from "@lumoo/core";
import { useToast } from "@/context/ToastContext";

/**
 * Après la première connexion par code WhatsApp, le compte s'appelle « Client Lumoo » :
 * on demande son prénom et son nom au client (enregistrés ensemble dans `name`), comme sur le site.
 * « Plus tard » ferme la fenêtre jusqu'au prochain lancement ; le nom se change aussi dans « Compte ».
 */
export function ClientNameModal() {
  const { user, updateUser } = useAuth();
  const { show: showToast } = useToast();
  const [later, setLater] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<{ first?: string; last?: string; form?: string }>({});
  const lastRef = useRef<TextInput>(null);

  if (later || !needsClientName(user)) return null;

  async function save() {
    if (!user) return;
    const first = firstName.trim().replace(/\s+/g, " ");
    const last = lastName.trim().replace(/\s+/g, " ");
    const local: typeof errors = {};
    if (first.length < 2) local.first = "Entre ton prénom (2 lettres au moins).";
    if (last.length < 2) local.last = "Entre ton nom (2 lettres au moins).";
    setErrors(local);
    if (local.first || local.last) return;
    setSaving(true);
    try {
      await updateUser(user.id, { name: `${first} ${last}` });
      showToast(`Merci ${first} !`);
    } catch (e) {
      setErrors({ form: errorMessage(e) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={() => setLater(true)}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 items-center justify-center bg-black/50 p-5">
        <View className="w-full max-w-sm gap-4 rounded-3xl bg-white p-6">
          <View>
            <Text accessibilityRole="header" className="font-display text-xl text-gray-900">Bienvenue sur Lumoo !</Text>
            <Text className="mt-1 font-body text-sm text-gray-600">
              Ton compte est créé. Indique ton prénom et ton nom : le livreur saura qui demander.
            </Text>
          </View>

          <NameField
            label="Prénom"
            value={firstName}
            onChange={(t) => { setFirstName(t); setErrors(({ first: _, ...rest }) => rest); }}
            placeholder="Ex : Aminata"
            error={errors.first}
            autoComplete="given-name"
            onSubmit={() => lastRef.current?.focus()}
            autoFocus
          />
          <NameField
            inputRef={lastRef}
            label="Nom"
            value={lastName}
            onChange={(t) => { setLastName(t); setErrors(({ last: _, ...rest }) => rest); }}
            placeholder="Ex : Traoré"
            error={errors.last}
            autoComplete="family-name"
            onSubmit={save}
          />
          {errors.form ? <Text accessibilityRole="alert" className="font-body-semibold text-sm text-red-700">{errors.form}</Text> : null}

          <Pressable
            onPress={save}
            disabled={saving}
            accessibilityRole="button"
            accessibilityState={{ disabled: saving, busy: saving }}
            className={`h-12 flex-row items-center justify-center gap-2 rounded-2xl bg-brand active:scale-95 ${saving ? "opacity-60" : ""}`}
          >
            {saving ? <ActivityIndicator color="#ffffff" /> : null}
            <Text className="font-display-semibold text-base text-white">Enregistrer</Text>
          </Pressable>
          <Pressable
            onPress={() => setLater(true)}
            accessibilityRole="button"
            className="-mt-2 h-11 items-center justify-center rounded-2xl active:bg-gray-100"
          >
            <Text className="font-body-semibold text-sm text-gray-600">Plus tard</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function NameField({
  inputRef,
  label,
  value,
  onChange,
  placeholder,
  error,
  autoComplete,
  onSubmit,
  autoFocus,
}: {
  inputRef?: React.RefObject<TextInput | null>;
  label: string;
  value: string;
  onChange: (t: string) => void;
  placeholder: string;
  error?: string;
  autoComplete: "given-name" | "family-name";
  onSubmit: () => void;
  autoFocus?: boolean;
}) {
  return (
    <View>
      <Text className="mb-1 ml-1 font-body-semibold text-sm text-gray-700">{label}</Text>
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor="#6B7280"
        accessibilityLabel={label}
        autoComplete={autoComplete}
        autoCapitalize="words"
        autoFocus={autoFocus}
        maxLength={60}
        returnKeyType={autoComplete === "given-name" ? "next" : "done"}
        onSubmitEditing={onSubmit}
        className={`min-h-12 rounded-2xl border bg-gray-50 px-4 py-3 font-body text-base text-gray-900 ${error ? "border-red-600" : "border-gray-200"}`}
      />
      {error ? <Text className="mt-1 ml-1 font-body-semibold text-sm text-red-700">{error}</Text> : null}
    </View>
  );
}
