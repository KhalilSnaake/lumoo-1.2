import { http } from '../lib/http';

/** Numéro malien au format international (+223 suivi de 8 chiffres). */
export function normalizeMaliPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (/^223\d{8}$/.test(digits)) return `+${digits}`;
  if (/^\d{8}$/.test(digits)) return `+223${digits}`;
  throw new Error('Saisissez un numéro malien valide à 8 chiffres.');
}

/** Faut-il vérifier le numéro avant de commander ? (réglage PHONE_VERIFICATION_REQUIRED de l'API) */
export async function apiGetPhoneVerificationRequired(): Promise<boolean> {
  try {
    const res = await http.get<{ required: boolean }>('/phone/requirements');
    return res.required === true;
  } catch {
    // Hors connexion : on ne bloque pas l'écran, l'API refusera la commande si c'est exigé.
    return false;
  }
}

/** Ce numéro a-t-il déjà été vérifié (il y a moins de 90 jours) ? */
export async function apiIsPhoneVerified(phone: string): Promise<boolean> {
  const res = await http.post<{ verified: boolean }>('/phone/status', { phone: normalizeMaliPhone(phone) });
  return res.verified === true;
}

/** Envoie le code de vérification par WhatsApp (limité en fréquence par l'API). */
export async function apiSendPhoneVerificationCode(phone: string): Promise<void> {
  await http.post('/phone/send-code', { phone: normalizeMaliPhone(phone) });
}

/** Vérifie le code reçu. `attemptsLeft` n'est renseigné que si le code est faux. */
export async function apiVerifyPhoneCode(
  phone: string,
  code: string,
): Promise<{ verified: boolean; attemptsLeft?: number }> {
  const res = await http.post<{ verified: boolean; attempts_left?: number }>('/phone/verify', {
    phone: normalizeMaliPhone(phone),
    code: code.trim(),
  });
  return { verified: res.verified === true, attemptsLeft: res.attempts_left };
}
