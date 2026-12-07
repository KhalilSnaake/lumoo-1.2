import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Product } from "@lumoo/core";

// Première page de chaque liste (accueil, catégorie) gardée sur l'appareil pour l'afficher sans réseau.
const PREFIX = "lumoo.catalog.v1.";

type Entry = { products: Product[]; hasMore: boolean };

export async function readCatalogCache(key: string): Promise<Entry | null> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Entry;
    return Array.isArray(parsed.products) ? parsed : null;
  } catch {
    return null;
  }
}

export function writeCatalogCache(key: string, entry: Entry): void {
  AsyncStorage.setItem(PREFIX + key, JSON.stringify(entry)).catch(() => undefined);
}
