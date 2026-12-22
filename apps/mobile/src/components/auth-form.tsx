import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from "react-native";
import { ArrowLeft, Eye, EyeOff, Lock, Mail, MailCheck, User, UserCog } from "lucide-react-native";
import { router } from "expo-router";
import {
  apiRequestPasswordReset,
  errorMessage,
  isValidPhone,
  needsClientName,
  useAuth,
  usePhoneCode,
  LEGAL_DOC_LINKS,
} from "@lumoo/core";
import { PhoneInput } from "./PhoneInput";
import { PhoneCodeBox } from "./phone-verification";
import { HomeBanner } from "./ad-banner";
import { useToast } from "@/context/ToastContext";

type Mode = "client" | "team" | "reset";

const CARD_SHADOW = {
  shadowColor: "#0F172A",
  shadowOpacity: 0.06,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 6 },
  elevation: 3,
} as const;

/**
 * Connexion à Lumoo, comme sur le site :
 * - Clients : uniquement le numéro de téléphone et un code reçu sur WhatsApp. Un numéro nouveau
 *   crée le compte ; le nom est demandé juste après (ClientNameModal).
 * - Livreurs : identifiant + mot de passe, derrière le lien « Espace livreur ».
 *   Les administrateurs n'utilisent pas l'appli : l'API leur refuse la connexion ici (console seulement).
 *   L'API refuse aussi la connexion par code aux comptes livreur.
 */
export function AuthForm() {
  const { login, loginWithPhoneCode } = useAuth();
  const { show: showToast } = useToast();
  const [mode, setMode] = useState<Mode>("client");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Client : connexion (ou création du compte) par code WhatsApp.
  const [codePhone, setCodePhone] = useState("");
  const submitCode = useCallback(
    async (normalized: string, code: string) => {
      const u = await loginWithPhoneCode(normalized, code);
      // Nouveau compte : pas encore de nom (il est demandé juste après).
      showToast(needsClientName(u) ? "Bienvenue sur Lumoo !" : `Bienvenue ${u.name} !`);
      return true as const;
    },
    [loginWithPhoneCode, showToast],
  );
  const phoneCode = usePhoneCode(codePhone, submitCode);

  // Équipe : identifiant + mot de passe.
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Mot de passe oublié (équipe).
  const [resetEmail, setResetEmail] = useState("");
  const [resetSent, setResetSent] = useState(false);

  // Remonte le champ focalisé juste au-dessus du clavier (coordonnées écran absolues
  // via measureInWindow + screenY → robuste sur Android resize/pan et nouvelle archi).
  const scrollRef = useRef<ScrollView>(null);
  const scrollYRef = useRef(0);
  const kbTopRef = useRef(0);
  const focusedRef = useRef<TextInput | null>(null);
  const [kbHeight, setKbHeight] = useState(0);

  const ensureVisible = useCallback((node: TextInput | null) => {
    const scroller = scrollRef.current;
    if (!node || !scroller) return;
    node.measureInWindow((_x, y, _w, h) => {
      const kbTop = kbTopRef.current;
      if (kbTop <= 0) return;
      const overlap = y + h + 24 - kbTop;
      if (overlap > 0) scroller.scrollTo({ y: scrollYRef.current + overlap, animated: true });
    });
  }, []);

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", (e) => {
      kbTopRef.current = e.endCoordinates.screenY;
      setKbHeight(e.endCoordinates.height);
      setTimeout(() => ensureVisible(focusedRef.current), 60);
    });
    const hide = Keyboard.addListener("keyboardDidHide", () => {
      kbTopRef.current = 0;
      setKbHeight(0);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [ensureVisible]);

  const handleFieldFocus = useCallback(
    (node: TextInput | null) => {
      focusedRef.current = node;
      if (kbTopRef.current > 0) setTimeout(() => ensureVisible(node), 60);
    },
    [ensureVisible],
  );

  function goTo(next: Mode) {
    setMode(next);
    setError(null);
    setResetSent(false);
  }

  async function handleTeamLogin() {
    if (!identifier.trim() || !password) {
      setError("Renseigne ton identifiant et ton mot de passe.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const u = await login(identifier.trim(), password);
      if (u) showToast(`Bienvenue ${u.name} !`);
      else setError("Identifiant ou mot de passe incorrect.");
    } catch (e) {
      setError(errorMessage(e, "Erreur lors de la connexion."));
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPassword() {
    const email = resetEmail.trim().toLowerCase();
    if (!email) {
      setError("Renseigne ton e-mail.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await apiRequestPasswordReset(email);
      setResetSent(true);
    } catch (e) {
      setError(errorMessage(e, "Erreur lors de la demande."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView
      ref={scrollRef}
      className="flex-1 bg-gray-50"
      contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 40, paddingBottom: kbHeight + 32 }}
      onScroll={(e) => {
        scrollYRef.current = e.nativeEvent.contentOffset.y;
      }}
      scrollEventThrottle={16}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      showsVerticalScrollIndicator={false}
    >
      {/* Hero marque */}
      <View className="mb-6">
        <HomeBanner />
      </View>

      <View className="rounded-3xl bg-white p-5" style={CARD_SHADOW}>
        {mode === "client" ? (
          <View className="gap-4">
            <View>
              <Text accessibilityRole="header" className="font-display text-xl text-gray-900">Connexion</Text>
              <Text className="mt-1 font-body text-sm text-gray-600">
                Entre ton numéro : tu reçois un code sur WhatsApp. Nouveau client ? Ton compte est créé tout seul.
              </Text>
            </View>
            <PhoneInput value={codePhone} onChange={setCodePhone} label="Numéro de téléphone (WhatsApp)" />
            <PhoneCodeBox
              code={phoneCode}
              phoneReady={isValidPhone(codePhone)}
              title="Code de connexion"
              description="Un code à 6 chiffres, valable quelques minutes. Si tu as déjà commandé avec ce numéro, tu retrouveras tes commandes."
              verifyLabel="Se connecter"
              verifiedText="Connecté"
            />
            <View className="items-center border-t border-gray-100 pt-3">
              <LinkButton
                label="Espace livreur"
                icon={<UserCog size={18} color="#4B5563" />}
                onPress={() => goTo("team")}
              />
            </View>
          </View>
        ) : null}

        {mode === "team" ? (
          <View>
            <View className="mb-4">
              <Text accessibilityRole="header" className="font-display text-xl text-gray-900">Espace livreur</Text>
              <Text className="mt-1 font-body text-sm text-gray-600">Réservé aux livreurs Lumoo.</Text>
            </View>
            <Field
              label="E-mail ou numéro de téléphone"
              icon={<User size={18} color="#6B7280" />}
              value={identifier}
              onChangeText={setIdentifier}
              placeholder="ton@email.com ou 70 11 22 33"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username"
              onFocusNode={handleFieldFocus}
            />
            <Field
              label="Mot de passe"
              icon={<Lock size={18} color="#6B7280" />}
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoComplete="current-password"
              onSubmitEditing={handleTeamLogin}
              returnKeyType="go"
              onFocusNode={handleFieldFocus}
              right={
                <Pressable
                  onPress={() => setShowPassword((s) => !s)}
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                  className="h-11 w-11 items-center justify-center rounded-xl active:bg-gray-100"
                >
                  {showPassword ? <EyeOff size={20} color="#6B7280" /> : <Eye size={20} color="#6B7280" />}
                </Pressable>
              }
            />
            <ErrorText error={error} />
            <PrimaryButton label="Se connecter" loadingLabel="Connexion…" loading={loading} onPress={handleTeamLogin} />
            <View className="mt-2 flex-row flex-wrap items-center justify-between gap-x-4">
              <LinkButton label="Connexion client" icon={<ArrowLeft size={18} color="#374151" />} onPress={() => goTo("client")} />
              <LinkButton label="Mot de passe oublié ?" onPress={() => goTo("reset")} />
            </View>
          </View>
        ) : null}

        {mode === "reset" && !resetSent ? (
          <View>
            <View className="mb-4">
              <Text accessibilityRole="header" className="font-display text-xl text-gray-900">Mot de passe oublié</Text>
              <Text className="mt-1 font-body text-sm text-gray-600">
                Entre ton e-mail : on t'envoie un lien pour choisir un nouveau mot de passe.
              </Text>
            </View>
            <Field
              label="E-mail"
              icon={<Mail size={18} color="#6B7280" />}
              value={resetEmail}
              onChangeText={setResetEmail}
              placeholder="ton@email.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              onSubmitEditing={handleResetPassword}
              returnKeyType="send"
              onFocusNode={handleFieldFocus}
            />
            <ErrorText error={error} />
            <PrimaryButton label="Envoyer le lien" loadingLabel="Envoi…" loading={loading} onPress={handleResetPassword} />
            <View className="mt-2">
              <LinkButton label="Retour" icon={<ArrowLeft size={18} color="#374151" />} onPress={() => goTo("team")} />
            </View>
          </View>
        ) : null}

        {mode === "reset" && resetSent ? (
          <View className="items-center gap-3">
            <MailCheck size={40} color="#15803d" />
            <Text accessibilityRole="alert" className="font-display text-lg text-gray-900">Vérifie ta boîte mail</Text>
            <Text className="text-center font-body text-sm text-gray-600">
              Si un compte existe pour <Text className="font-body-semibold text-gray-800">{resetEmail.trim()}</Text>, un e-mail vient
              d'être envoyé. Ouvre-le et touche « Réinitialiser le mot de passe ». Pense à regarder les spams ; le lien expire au
              bout d'une heure.
            </Text>
            <LinkButton label="Retour à la connexion" icon={<ArrowLeft size={18} color="#374151" />} onPress={() => goTo("team")} />
          </View>
        ) : null}
      </View>

      <LegalFooter />
    </ScrollView>
  );
}

function PrimaryButton({ label, loadingLabel, loading, onPress }: { label: string; loadingLabel: string; loading: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={loading}
      accessibilityRole="button"
      accessibilityState={{ disabled: loading, busy: loading }}
      style={CARD_SHADOW}
      className={`mt-3 h-12 flex-row items-center justify-center gap-2 rounded-2xl bg-brand active:scale-95 ${loading ? "opacity-60" : ""}`}
    >
      {loading ? <ActivityIndicator color="#ffffff" /> : null}
      <Text className="font-display-semibold text-base text-white">{loading ? loadingLabel : label}</Text>
    </Pressable>
  );
}

function LinkButton({ label, icon, onPress }: { label: string; icon?: ReactNode; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className="min-h-11 flex-row items-center gap-2 rounded-xl px-1 active:opacity-70"
    >
      {icon}
      <Text className="font-body-semibold text-sm text-gray-700">{label}</Text>
    </Pressable>
  );
}

function ErrorText({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <Text accessibilityRole="alert" accessibilityLiveRegion="assertive" className="mb-1 ml-1 font-body-semibold text-sm text-red-700">
      {error}
    </Text>
  );
}

type FieldProps = TextInputProps & {
  label: string;
  icon: ReactNode;
  right?: ReactNode;
  onFocusNode?: (node: TextInput | null) => void;
};

function Field({ label, icon, right, onFocus, onBlur, onFocusNode, ...inputProps }: FieldProps) {
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<TextInput>(null);
  return (
    <View className="mb-3">
      <Text className="mb-1 ml-1 font-body-semibold text-sm text-gray-700">{label}</Text>
      <View className={`min-h-12 flex-row items-center rounded-2xl border bg-gray-50 pl-3 ${focused ? "border-brand" : "border-gray-200"}`}>
        {icon}
        <TextInput
          ref={inputRef}
          accessibilityLabel={label}
          className="flex-1 px-2 py-3 font-body text-base text-gray-900"
          placeholderTextColor="#6B7280"
          {...inputProps}
          onFocus={(e) => {
            setFocused(true);
            onFocusNode?.(inputRef.current);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
        />
        {right}
      </View>
    </View>
  );
}

function LegalFooter() {
  const rows: { slug: string; label: string }[][] = [];
  for (let i = 0; i < LEGAL_DOC_LINKS.length; i += 2) {
    rows.push(LEGAL_DOC_LINKS.slice(i, i + 2));
  }
  return (
    <View className="mt-16">
      <Text className="mb-5 px-6 text-center font-body text-xs leading-5 text-gray-600">
        En créant un compte, tu acceptes :
      </Text>
      <View className="gap-3">
        {rows.map((row, ri) => (
          <View key={ri} className="flex-row gap-3">
            {row.map((l) => (
              <Pressable
                key={l.slug}
                onPress={() => router.push(`/legal/${l.slug}`)}
                accessibilityRole="link"
                accessibilityLabel={l.label}
                className="min-h-12 flex-1 items-center justify-center rounded-2xl border border-gray-200 bg-white px-3 active:opacity-70"
              >
                <Text className="font-body-semibold text-xs text-brand">{l.label}</Text>
              </Pressable>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}
