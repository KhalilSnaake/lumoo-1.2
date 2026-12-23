import { useEffect } from "react";
import { AccessibilityInfo, Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Bell, X } from "lucide-react-native";
import { useNotifications } from "@lumoo/core";

const SHOW_MS = 8000;

/**
 * Bandeau « nouvelle notification » en haut de l'écran, sur tous les écrans : le titre de chaque
 * notification qui arrive pendant que l'appli est ouverte. Le son est celui de la notification push
 * (son Lumoo du canal Android). Disparaît seul après 8 s ; un appui ouvre la commande ou la liste.
 */
export function NotificationBanner() {
  const { incoming, dismissIncoming, markAsRead } = useNotifications();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!incoming) return;
    AccessibilityInfo.announceForAccessibility(`Nouvelle notification : ${incoming.title}`);
    const t = setTimeout(dismissIncoming, SHOW_MS);
    return () => clearTimeout(t);
  }, [incoming, dismissIncoming]);

  if (!incoming) return null;

  const open = () => {
    dismissIncoming();
    if (incoming.orderId) {
      void markAsRead(incoming.id);
      router.push(`/commande/${incoming.orderId}`);
    } else {
      router.push("/notifications");
    }
  };

  return (
    <View pointerEvents="box-none" className="absolute left-0 right-0 z-50 px-3" style={{ top: insets.top + 6 }}>
      <View className="flex-row items-start rounded-2xl border border-gray-200 bg-white p-2 shadow-lg">
        <Pressable
          onPress={open}
          accessibilityRole="button"
          accessibilityLabel={`Nouvelle notification : ${incoming.title}. Ouvrir`}
          className="min-h-[44px] flex-1 flex-row items-start rounded-xl p-1 active:bg-gray-50"
        >
          <View className="h-10 w-10 items-center justify-center rounded-full bg-brand">
            <Bell size={20} color="#ffffff" />
          </View>
          <View className="ml-3 flex-1">
            <Text className="font-body-semibold text-xs uppercase text-green-700">Nouvelle notification</Text>
            <Text className="font-display text-base text-ink" numberOfLines={2}>{incoming.title}</Text>
            {incoming.message ? (
              <Text className="font-body text-sm text-gray-600" numberOfLines={2}>{incoming.message}</Text>
            ) : null}
          </View>
        </Pressable>
        <Pressable
          onPress={dismissIncoming}
          accessibilityRole="button"
          accessibilityLabel="Fermer la notification"
          className="h-11 w-11 items-center justify-center rounded-full active:bg-gray-100"
        >
          <X size={20} color="#4b5563" />
        </Pressable>
      </View>
    </View>
  );
}
