import { http } from '../lib/http';

/** Numéro malien au format international (+223 suivi de 8 chiffres). */
export function normalizeMaliPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (/^223\d{8}$/.test(digits)) return `+${digits}`;
  if (/^\d{8}$/.test(digits)) return `+223${digits}`;
  throw new Error('Saisissez un numéro malien valide à 8 chiffres.');
}

/**
 * Un client CONNECTÉ doit-il avoir vérifié son numéro pour commander ? (PHONE_VERIFICATION_REQUIRED).
 * Commander exige toujours une connexion : un visiteur se connecte d'abord par code.
 */
export async function apiGetPhoneVerificationRequired(): Promise<boolean> {
  try {
    const res = await http.get<{ required: boolean }>('/phone/requirements');
    return res.required === true;
  } catch {
    // Hors connexion : on ne bloque pas l'écran, l'API refusera la commande si c'est exigé.
    return false;
  }
}

/**
 * Envoie le code par WhatsApp. Il sert à se connecter (apiLoginWithPhoneCode) ou à vérifier le
 * numéro du compte connecté (apiVerifyOwnPhone). Un code demandé il y a moins d'une minute n'est pas
 * remplacé : l'API répond de la même façon, le code déjà reçu reste bon. Limites : ApiError 429 avec
 * un message en français (« Réessayez dans N min »).
 */
export async function apiSendPhoneVerificationCode(phone: string): Promise<void> {
  await http.post('/phone/send-code', { phone: normalizeMaliPhone(phone) });
}
