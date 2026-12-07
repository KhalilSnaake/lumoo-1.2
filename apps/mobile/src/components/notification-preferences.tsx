import { useEffect, useState } from "react";
import { Switch, Text, View } from "react-native";
import {
  useAuth,
  apiGetNotificationPreferences,
  apiUpdateNotificationPreferences,
  type NotificationPreferences as Prefs,
} from "@lumoo/core";

// Choix par catégorie des notifications reçues. L'API ne lit et ne modifie que les
// préférences de l'utilisateur connecté.
export function NotificationPreferences() {
  const { user } = useAuth();
  const [orderUpdates, setOrderUpdates] = useState(true);
  const [promotions, setPromotions] = useState(true);

  useEffect(() => {
    if (!user) return;
    apiGetNotificationPreferences()
      .then((p) => {
        setOrderUpdates(p.orderUpdates);
        setPromotions(p.promotions);
      })
      .catch(() => { /* hors ligne : valeurs par défaut */ });
  }, [user]);

  async function save(patch: Partial<Prefs>, rollback: () => void) {
    try {
      await apiUpdateNotificationPreferences(patch);
    } catch {
      rollback(); // l'interrupteur revient à sa position si l'enregistrement échoue
    }
  }

  if (!user) return null;

  return (
    <View className="overflow-hidden rounded-3xl bg-white">
      <View className="px-4 pt-4">
        <Text className="font-display text-base text-gray-900">Notifications</Text>
      </View>
      <PrefRow
        label="Suivi de mes commandes"
        value={orderUpdates}
        onChange={(v) => {
          setOrderUpdates(v);
          void save({ orderUpdates: v }, () => setOrderUpdates(!v));
        }}
      />
      <View className="ml-4 h-px bg-gray-100" />
      <PrefRow
        label="Offres & nouveautés"
        value={promotions}
        onChange={(v) => {
          setPromotions(v);
          void save({ promotions: v }, () => setPromotions(!v));
        }}
      />
    </View>
  );
}

function PrefRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View className="min-h-14 flex-row items-center justify-between px-4 py-2">
      <Text className="flex-1 font-body-semibold text-gray-800">{label}</Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: "#16a34a" }} accessibilityLabel={label} />
    </View>
  );
}
