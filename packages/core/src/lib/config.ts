import type { AsyncStorageLike } from './storage';

/**
 * Mode d'authentification auprès de l'API Laravel (Sanctum).
 * - 'cookie' : web. Session Laravel dans un cookie HttpOnly (illisible par JavaScript,
 *   donc protégé contre le vol par XSS) + jeton CSRF. Exige que le site et l'API soient
 *   sur le même site (ex. lumoo.ml et api.lumoo.ml, ou localhost:5173 et localhost:8080).
 * - 'token'  : mobile. Jeton personnel Sanctum envoyé dans l'en-tête Authorization,
 *   stocké via le `storage` injecté.
 */
export type AuthMode = 'cookie' | 'token';

export interface CoreConfig {
  /** URL de base de l'API, sans /api/v1 (ex. https://api.lumoo.ml ou http://localhost:8080). */
  apiUrl: string;
  authMode: AuthMode;
  /** Stockage du jeton (obligatoire en mode 'token'). */
  storage?: AsyncStorageLike;
  /** Nom de l'appareil envoyé à la connexion en mode 'token' (ex. "android"). */
  deviceName?: string;
  /** Nom du cookie CSRF en mode 'cookie'. Défaut : XSRF-TOKEN ; la console d'administration a le sien. */
  csrfCookie?: string;
  /** Délai max d'une requête, en ms. Défaut : 20 s (réseaux lents). */
  timeoutMs?: number;
}

let config: Required<Pick<CoreConfig, 'apiUrl' | 'authMode' | 'timeoutMs' | 'csrfCookie'>> &
  Pick<CoreConfig, 'storage' | 'deviceName'> | null = null;

export function initCore(cfg: CoreConfig): void {
  if (config) return;
  if (!cfg.apiUrl) throw new Error("initCore : apiUrl manquant (VITE_API_URL / EXPO_PUBLIC_API_URL).");
  if (cfg.authMode === 'token' && !cfg.storage) {
    throw new Error("initCore : un storage est obligatoire en mode 'token'.");
  }
  config = {
    apiUrl: cfg.apiUrl.replace(/\/+$/, ''),
    authMode: cfg.authMode,
    timeoutMs: cfg.timeoutMs ?? 20_000,
    csrfCookie: cfg.csrfCookie ?? 'XSRF-TOKEN',
    storage: cfg.storage,
    deviceName: cfg.deviceName,
  };
}

export function getConfig() {
  if (!config) {
    throw new Error("Lumoo core non initialisé : appelez initCore(config) au démarrage de l'app.");
  }
  return config;
}

/** Réservé aux tests. */
export function __resetConfigForTests(): void {
  config = null;
}
