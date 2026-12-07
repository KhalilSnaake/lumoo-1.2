import { http } from '../lib/http';
import { INVALID_PHONE_MESSAGE, tryNormalizePhone } from '../utils/phone';

/** Numéro au format international (« +22370112233 ») ; erreur s'il est incomplet (voir utils/phone). */
export function normalizePhone(phone: string): string {
  const normalized = tryNormalizePhone(phone);
  if (!normalized) throw new Error(INVALID_PHONE_MESSAGE);
  return normalized;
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
  await http.post('/phone/send-code', { phone: normalizePhone(phone) });
}
