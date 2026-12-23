import "react-native-url-polyfill/auto";
import "../global.css";

import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import { Stack, router, useRootNavigationState } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import {
  useFonts,
  SplineSans_600SemiBold,
  SplineSans_700Bold,
} from "@expo-google-fonts/spline-sans";
import { Inter_400Regular, Inter_600SemiBold } from "@expo-google-fonts/inter";
import {
  initCore,
  useAuth,
  useNotifications,
  AuthProvider,
  NotificationProvider,
  AdProvider,
  ProductProvider,
  CategoryProvider,
  CartProvider,
  OrderProvider,
} from "@lumoo/core";
import { mobileStorage } from "../lib/storage";
import { API_URL } from "../lib/env";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { ServerStatusBanner } from "@/components/server-status-banner";
import { NotificationBanner } from "@/components/notification-banner";
import { NotificationBell } from "@/components/notification-bell";
import { CreateAccountModal } from "@/components/create-account-modal";
import { ClientNameModal } from "@/components/client-name-modal";
import { ToastProvider } from "@/context/ToastContext";
import * as Notifications from "expo-notifications";
import { registerForPushNotifications } from "@/lib/push";
import { getRecentOrders } from "@/lib/recent-orders";

// Mobile : jeton Sanctum envoyé dans l'en-tête Authorization (stocké via mobileStorage).
initCore({
  apiUrl: API_URL,
  authMode: "token",
  storage: mobileStorage,
  deviceName: `lumoo-${Platform.OS}`,
});

SplashScreen.preventAutoHideAsync();

// Enregistre le token push (lié au user_id si connecté) et route au tap sur une notif.
// Doit vivre DANS les providers (utilise useAuth).
// Connecté → détail (RLS) ; invité → suivi avec le code lu en LOCAL (le code n'est JAMAIS dans le push).
async function openOrderFromNotification(orderId: string, isLoggedIn: boolean) {
  if (isLoggedIn) {
    router.push(`/commande/${orderId}`);
    return;
  }
  const recents = await getRecentOrders();
  const found = recents.find((o) => o.id === orderId);
  if (found) router.push({ pathname: "/suivi", params: { id: orderId, code: found.code } });
  else router.push("/suivi");
}

// expo-notifications n'existe pas sur le web : on n'y appelle pas le hook (Platform.OS ne change jamais).
const useLastNotificationResponse =
  Platform.OS === "web" ? () => null : Notifications.useLastNotificationResponse;

function PushRegistrar() {
  const { user } = useAuth();
  const { fetchNotifications } = useNotifications();
  const lastResponse = useLastNotificationResponse();
  const navState = useRootNavigationState();
  const handledRef = useRef<string | null>(null);

  // Enregistre le token au démarrage et à chaque (dé)connexion.
  useEffect(() => {
    void registerForPushNotifications();
  }, [user?.id]);

  // Notification reçue appli ouverte : la liste est rechargée tout de suite (cloche et bandeau
  // à jour sans attendre le prochain rafraîchissement).
  useEffect(() => {
    const sub = Notifications.addNotificationReceivedListener(() => { void fetchNotifications(); });
    return () => sub.remove();
  }, [fetchNotifications]);

  // Tap sur une notif — app ouverte OU démarrage à froid (le hook capte la notif qui a lancé l'app).
  useEffect(() => {
    if (!lastResponse || !navState?.key) return; // attendre que la navigation soit prête (cold start)
    const notifId = lastResponse.notification.request.identifier;
    if (handledRef.current === notifId) return; // évite le double-traitement
    const orderId = lastResponse.notification.request.content.data?.orderId as string | undefined;
    if (!orderId) return;
    handledRef.current = notifId;
    void openOrderFromNotification(orderId, !!user);
  }, [lastResponse, navState?.key, user]);

  return null;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    SplineSans_600SemiBold,
    SplineSans_700Bold,
    Inter_400Regular,
    Inter_600SemiBold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <ToastProvider>
    <AuthProvider>
      <NotificationProvider>
      <AdProvider>
      <ProductProvider>
        <CategoryProvider>
          <CartProvider>
            <OrderProvider>
              <Stack screenOptions={{ headerShown: false, headerRight: () => <NotificationBell /> }}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen
                  name="produit/[id]"
                  options={{
                    headerShown: true,
                    title: "Produit",
                    headerStyle: { backgroundColor: "#ffffff" },
                    headerTintColor: "#16a34a",
                    headerTitleStyle: { fontWeight: "800", color: "#16a34a" },
                  }}
                />
                <Stack.Screen name="checkout" options={{ headerShown: false }} />
                <Stack.Screen name="reset-password" options={{ headerShown: false }} />
                <Stack.Screen
                  name="legal/[doc]"
                  options={{
                    headerShown: true,
                    title: "Informations légales",
                    headerStyle: { backgroundColor: "#ffffff" },
                    headerTintColor: "#16a34a",
                    headerTitleStyle: { fontWeight: "800", color: "#16a34a" },
                  }}
                />
                <Stack.Screen
                  name="notifications"
                  options={{
                    headerShown: true,
                    title: "Notifications",
                    headerRight: () => null,
                    headerStyle: { backgroundColor: "#ffffff" },
                    headerTintColor: "#16a34a",
                    headerTitleStyle: { fontWeight: "800", color: "#16a34a" },
                  }}
                />
                <Stack.Screen
                  name="commande/[id]"
                  options={{
                    headerShown: true,
                    title: "Commande",
                    headerStyle: { backgroundColor: "#ffffff" },
                    headerTintColor: "#16a34a",
                    headerTitleStyle: { fontWeight: "800", color: "#16a34a" },
                  }}
                />
                <Stack.Screen
                  name="changer-mot-de-passe"
                  options={{
                    headerShown: true,
                    title: "Mot de passe",
                    headerStyle: { backgroundColor: "#ffffff" },
                    headerTintColor: "#16a34a",
                    headerTitleStyle: { fontWeight: "800", color: "#16a34a" },
                  }}
                />
                <Stack.Screen
                  name="apropos"
                  options={{
                    presentation: "modal",
                    headerShown: true,
                    title: "À propos",
                    headerStyle: { backgroundColor: "#ffffff" },
                    headerTintColor: "#16a34a",
                    headerTitleStyle: { fontWeight: "800", color: "#16a34a" },
                  }}
                />
                <Stack.Screen
                  name="contact"
                  options={{
                    headerShown: true,
                    title: "Nous contacter",
                    headerStyle: { backgroundColor: "#ffffff" },
                    headerTintColor: "#16a34a",
                    headerTitleStyle: { fontWeight: "800", color: "#16a34a" },
                  }}
                />
              </Stack>
              <PushRegistrar />
              <WhatsAppButton />
              <ServerStatusBanner />
              <NotificationBanner />
              <CreateAccountModal />
              <ClientNameModal />
              <StatusBar style="dark" />
            </OrderProvider>
          </CartProvider>
        </CategoryProvider>
      </ProductProvider>
      </AdProvider>
      </NotificationProvider>
    </AuthProvider>
    </ToastProvider>
  );
}
