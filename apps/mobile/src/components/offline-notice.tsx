import { Pressable, Text, View } from "react-native";
import { RefreshCw, WifiOff } from "lucide-react-native";

// Bandeau « Pas de connexion » : près du contenu concerné, avec une action pour réessayer.
export function OfflineNotice({ stale, onRetry }: { stale: boolean; onRetry: () => void }) {
  return (
    <View
      accessibilityRole="alert"
      className="mx-3 mt-3 flex-row items-center rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2"
    >
      <WifiOff size={20} color="#92400E" />
      <View className="ml-3 flex-1">
        <Text className="font-body-semibold text-amber-900">Pas de connexion</Text>
        {stale ? (
          <Text className="font-body text-xs text-amber-900">Derniers produits enregistrés sur ton téléphone.</Text>
        ) : null}
      </View>
      <Pressable
        onPress={onRetry}
        accessibilityRole="button"
        accessibilityLabel="Réessayer"
        hitSlop={4}
        className="h-11 w-11 items-center justify-center rounded-full active:bg-amber-100"
      >
        <RefreshCw size={20} color="#92400E" />
      </Pressable>
    </View>
  );
}
