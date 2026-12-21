import { Pressable, Text, View } from "react-native";
import { Stack, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft, PackageSearch, ShoppingBasket } from "lucide-react-native";

// Lien inconnu (lien partagé ancien, notification vers un écran retiré…) : écran 404 aux couleurs
// de Lumoo, avec deux chemins pour repartir, au lieu de l'écran technique d'Expo Router.
export default function NotFoundScreen() {
  const insets = useSafeAreaInsets();
  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/"));

  return (
    <>
      <Stack.Screen options={{ headerShown: false, title: "Page introuvable" }} />
      <View
        className="flex-1 items-center justify-center bg-white px-6"
        style={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }}
      >
        <Text
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          className="font-display text-[96px] leading-[104px] text-brand/15"
        >
          404
        </Text>
        <View className="-mt-16 h-20 w-20 items-center justify-center rounded-3xl bg-brand shadow-lg shadow-brand/30">
          <PackageSearch size={40} color="#ffffff" />
        </View>

        <Text accessibilityRole="header" className="mt-8 text-center font-display text-2xl text-gray-900">
          Oups, cette page n’existe pas
        </Text>
        <Text className="mt-3 text-center font-body text-base leading-6 text-gray-600">
          Le lien est peut-être ancien ou incomplet. Tous nos produits vous attendent à l’accueil.
        </Text>

        <Pressable
          onPress={() => router.replace("/")}
          accessibilityRole="button"
          className="mt-10 min-h-[52px] w-full flex-row items-center justify-center rounded-2xl bg-brand px-6 active:scale-95 active:bg-brand-dark"
        >
          <ShoppingBasket size={20} color="#ffffff" />
          <Text className="ml-2 font-display-semibold text-base text-white">Voir les produits</Text>
        </Pressable>
        <Pressable
          onPress={goBack}
          accessibilityRole="button"
          className="mt-3 min-h-[52px] w-full flex-row items-center justify-center rounded-2xl border-2 border-brand bg-white px-6 active:scale-95 active:bg-green-50"
        >
          <ArrowLeft size={20} color="#15803d" />
          <Text className="ml-2 font-display-semibold text-base text-green-700">Revenir en arrière</Text>
        </Pressable>
      </View>
    </>
  );
}
