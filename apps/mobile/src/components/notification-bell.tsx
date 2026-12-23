import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { Bell } from "lucide-react-native";
import { useAuth, useNotifications } from "@lumoo/core";

/** Cloche des notifications, dans l'en-tête de tous les écrans (pour un compte connecté). */
export function NotificationBell() {
  const { unreadCount } = useNotifications();
  const { user } = useAuth();
  if (!user) return null;

  return (
    <Pressable
      onPress={() => router.push("/notifications")}
      accessibilityRole="button"
      accessibilityLabel={
        unreadCount > 0 ? `Notifications, ${unreadCount} non lues` : "Notifications"
      }
      className="mr-2 h-11 w-11 items-center justify-center rounded-full active:bg-green-50"
    >
      <Bell size={24} color="#16a34a" />
      {unreadCount > 0 && (
        <View className="absolute right-0.5 top-0.5 h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-red-600 px-1">
          <Text className="text-[11px] font-bold text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </Text>
        </View>
      )}
    </Pressable>
  );
}
