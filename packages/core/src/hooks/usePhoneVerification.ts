import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from '../lib/http';
import {
  apiGetPhoneVerificationRequired,
  apiIsPhoneVerified,
  apiSendPhoneVerificationCode,
  apiVerifyPhoneCode,
  normalizeMaliPhone,
} from '../services/phone';

export type PhoneVerificationStatus = 'idle' | 'sending' | 'sent' | 'verifying' | 'verified';

const RESEND_SECONDS = 60;

function tryNormalize(phone: string): string | null {
  try {
    return normalizeMaliPhone(phone);
  } catch {
    return null;
  }
}

/**
 * Étape « vérifier mon numéro » d'une commande (même logique sur le site et le mobile).
 * `canOrder` est vrai quand la vérification n'est pas exigée par l'API, ou quand le numéro
 * saisi est vérifié. Changer le numéro annule la vérification en cours.
 */
export function usePhoneVerification(phone: string) {
  const [required, setRequired] = useState<boolean | null>(null);
  const [status, setStatus] = useState<PhoneVerificationStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  const normalized = tryNormalize(phone);

  useEffect(() => {
    let alive = true;
    apiGetPhoneVerificationRequired().then((v) => {
      if (alive) setRequired(v);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Nouveau numéro : on repart de zéro, puis on regarde s'il est déjà vérifié (client qui revient).
  const lastPhone = useRef<string | null>(null);
  useEffect(() => {
    if (lastPhone.current !== normalized) {
      lastPhone.current = normalized;
      setStatus('idle');
      setError(null);
      setCooldown(0);
    }
    if (!required || !normalized) return;
    let alive = true;
    apiIsPhoneVerified(normalized)
      .then((ok) => {
        if (alive && ok) setStatus('verified');
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [normalized, required]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const sendCode = useCallback(async () => {
    if (!normalized) {
      setError('Saisissez un numéro malien valide à 8 chiffres.');
      return;
    }
    setError(null);
    setStatus('sending');
    try {
      await apiSendPhoneVerificationCode(normalized);
      setStatus('sent');
      setCooldown(RESEND_SECONDS);
    } catch (e) {
      setStatus('idle');
      setError(errorMessage(e));
    }
  }, [normalized]);

  const verify = useCallback(
    async (code: string) => {
      if (!normalized) return;
      setError(null);
      setStatus('verifying');
      try {
        const res = await apiVerifyPhoneCode(normalized, code);
        if (res.verified) {
          setStatus('verified');
        } else {
          setStatus('sent');
          const left = res.attemptsLeft ?? 0;
          setError(left > 0 ? `Code incorrect. Il vous reste ${left} essai${left > 1 ? 's' : ''}.` : 'Code incorrect.');
        }
      } catch (e) {
        setStatus('sent');
        setError(errorMessage(e));
      }
    },
    [normalized],
  );

  return {
    required,
    status,
    error,
    cooldown,
    canOrder: required === false || status === 'verified',
    sendCode,
    verify,
  };
}
