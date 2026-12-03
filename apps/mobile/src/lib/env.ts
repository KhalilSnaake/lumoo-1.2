import Constants from "expo-constants";

const extra = (Constants.expoConfig?.extra ?? {}) as Record<string, string>;

/**
 * URL de l'API Laravel, sans /api/v1.
 * En local sur téléphone : l'adresse IP du PC sur le Wi-Fi (ex. http://192.168.1.20:8080),
 * pas « localhost », qui désigne le téléphone lui-même.
 */
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? extra.apiUrl ?? "";
