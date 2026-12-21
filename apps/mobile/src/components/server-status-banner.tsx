import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { usePathname } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { RefreshCw, WifiOff } from "lucide-react-native";
import { useApiStatus } from "@lumoo/core";

// Écrans qui ont déjà leur propre bandeau « Pas de connexion », près des produits (OfflineNotice).
const SCREENS_WITH_OWN_NOTICE = new Set(["/", "/catalogue"]);

/**
 * Bandeau en haut de l'écran quand l'appli n'arrive plus à joindre le serveur (pas de réseau,
 * ou serveur Lumoo en panne). Nouvelle tentative automatique toutes les 15 s ; disparaît tout
 * seul au retour de la connexion. Le téléphone ne dit pas de façon fiable s'il a Internet :
 * le texte couvre les deux cas.
 */
export function ServerStatusBanner() {
  const status = useApiStatus();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();

  if (status.reachable || SCREENS_WITH_OWN_NOTICE.has(pathname)) return null;

  return (
    <View pointerEvents="box-none" className="absolute left-0 right-0 z-50 px-3" style={{ top: insets.top + 6 }}>
      <View
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        className="flex-row items-center rounded-2xl bg-gray-900 py-2 pl-3 pr-1 shadow-lg"
      >
        <WifiOff size={20} color="#FCD116" />
        <View className="ml-3 flex-1">
          <Text className="font-body-semibold text-sm text-white">Connexion à Lumoo impossible</Text>
          <Text className="font-body text-xs text-gray-200">
            Vérifiez vos données mobiles ou le Wi-Fi. Nouvel essai automatique.
          </Text>
        </View>
        <Pressable
          onPress={() => void status.retry()}
          disabled={status.checking}
          accessibilityRole="button"
          accessibilityLabel="Réessayer la connexion"
          accessibilityState={{ busy: status.checking }}
          className="h-11 w-11 items-center justify-center rounded-full active:bg-white/10"
        >
          {status.checking ? <ActivityIndicator color="#ffffff" /> : <RefreshCw size={20} color="#ffffff" />}
        </Pressable>
      </View>
    </View>
  );
}
