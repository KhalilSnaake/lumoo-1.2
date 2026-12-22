import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  Text,
  TextInput,
  View,
} from "react-native";
import { Search, X } from "lucide-react-native";
import { ProductCard } from "@/components/product-card";
import { HomeBanner } from "@/components/ad-banner";
import { HomeHero } from "@/components/home-hero";
import { OfflineNotice } from "@/components/offline-notice";
import { ProductGridSkeleton } from "@/components/skeleton";
import { useProductList } from "@/hooks/use-product-list";

export default function AccueilScreen() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  // Debounce de la recherche (évite une requête par frappe)
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  // Populaires d'abord, puis les plus récents.
  const { items, loading, refreshing, loadingMore, offline, stale, loadMore, refresh } = useProductList({
    search: debouncedSearch,
    popularFirst: true,
  });

  return (
    <View className="flex-1 bg-gray-50">
      {/* Barre de recherche fixe (hors liste → reste visible pendant le scroll) */}
      <View className="border-b border-gray-100 bg-white px-3 py-3">
        <View className="min-h-12 flex-row items-center rounded-2xl border border-gray-200 bg-gray-50 px-3">
          <Search size={18} color="#9CA3AF" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Rechercher un produit…"
            placeholderTextColor="#9CA3AF"
            accessibilityLabel="Rechercher un produit"
            returnKeyType="search"
            className="flex-1 px-2 py-2.5 font-body text-gray-900"
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch("")} hitSlop={10} accessibilityLabel="Effacer la recherche">
              <X size={18} color="#9CA3AF" />
            </Pressable>
          )}
        </View>
      </View>

      {loading && items.length === 0 ? (
        <ProductGridSkeleton />
      ) : (
        <FlatList
          className="flex-1"
          data={items}
          keyExtractor={(p) => String(p.id)}
          numColumns={2}
          contentContainerClassName="px-2 pb-8"
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          initialNumToRender={8}
          windowSize={7}
          removeClippedSubviews
          onEndReached={loadMore}
          onEndReachedThreshold={0.5}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor="#16a34a" colors={["#16a34a"]} />
          }
          ListHeaderComponent={
            <>
              {offline ? <OfflineNotice stale={stale && items.length > 0} onRetry={refresh} /> : null}
              {debouncedSearch ? (
                // En recherche : pas de bannière → les résultats remontent en haut (au-dessus du clavier)
                <View className="px-2 pb-1 pt-3">
                  <Text className="font-body text-gray-500">Résultats pour « {debouncedSearch} »</Text>
                </View>
              ) : (
                <View className="px-2 pt-4">
                  <HomeHero />
                  <View className="mt-4">
                    <HomeBanner />
                  </View>
                  <Text className="mt-4 font-display text-2xl text-gray-900">Nos produits</Text>
                </View>
              )}
            </>
          }
          renderItem={({ item }) => <ProductCard product={item} />}
          ListFooterComponent={
            loadingMore ? (
              <View className="py-4">
                <ActivityIndicator color="#16a34a" />
              </View>
            ) : null
          }
          ListEmptyComponent={
            <View className="mt-12 items-center px-8">
              <Search size={40} color="#D1D5DB" />
              <Text className="mt-3 text-center font-body text-gray-500">
                {offline
                  ? "Impossible de charger les produits. Vérifie ta connexion."
                  : debouncedSearch
                    ? `Aucun produit pour « ${debouncedSearch} ».`
                    : "Aucun produit."}
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}
