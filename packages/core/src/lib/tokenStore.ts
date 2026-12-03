import { getConfig } from './config';

// Jeton Sanctum du mode 'token' (mobile). En mode 'cookie' (web) il n'y a pas de jeton
// côté JavaScript : la session vit dans un cookie HttpOnly géré par le navigateur.
const KEY = 'lumoo.auth_token';
let cached: string | null | undefined;

export async function getToken(): Promise<string | null> {
  if (cached !== undefined) return cached;
  const { storage } = getConfig();
  cached = storage ? await storage.getItem(KEY) : null;
  return cached;
}

export async function setToken(token: string): Promise<void> {
  cached = token;
  await getConfig().storage?.setItem(KEY, token);
}

export async function clearToken(): Promise<void> {
  cached = null;
  await getConfig().storage?.removeItem(KEY);
}

/** Réservé aux tests. */
export function __resetTokenCacheForTests(): void {
  cached = undefined;
}
