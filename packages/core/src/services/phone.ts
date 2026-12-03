import { http } from '../lib/http';

/** Numéro malien au format international (+223 suivi de 8 chiffres). */
export function normalizeMaliPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (/^223\d{8}$/.test(digits)) return `+${digits}`;
  if (/^\d{8}$/.test(digits)) return `+223${digits}`;
  throw new Error('Saisissez un numéro malien valide à 8 chiffres.');
}

/** Envoie un code de vérification par SMS (limité en fréquence par l'API). */
export async function apiSendPhoneVerificationCode(phone: string): Promise<void> {
  await http.post('/phone/send-code', { phone: normalizeMaliPhone(phone) });
}

/** Vérifie le code reçu par SMS. */
export async function apiVerifyPhoneCode(phone: string, code: string): Promise<boolean> {
  const res = await http.post<{ verified: boolean }>('/phone/verify', {
    phone: normalizeMaliPhone(phone),
    code: code.trim(),
  });
  return res.verified === true;
}
