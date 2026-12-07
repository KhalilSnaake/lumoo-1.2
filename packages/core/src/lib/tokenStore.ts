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

// Preuve « appareil connu » (mode 'token') : renvoyée par l'API à chaque connexion réussie, renvoyée
// au login suivant. Si l'identifiant est bloqué après trop d'échecs (attaque d'un tiers), elle laisse
// encore entrer le titulaire avec le bon mot de passe sur ce téléphone. Gardée après la déconnexion
// (c'est son but). Ce n'est pas un identifiant : le mot de passe reste exigé. Sur le site, c'est un
// cookie HttpOnly posé par l'API : rien côté JavaScript.
const DEVICE_TRUST_KEY = 'lumoo.device_trust';

export async function getDeviceTrust(): Promise<string | null> {
  const { storage } = getConfig();
  return storage ? storage.getItem(DEVICE_TRUST_KEY) : null;
}

export async function setDeviceTrust(proof: string): Promise<void> {
  await getConfig().storage?.setItem(DEVICE_TRUST_KEY, proof);
}
