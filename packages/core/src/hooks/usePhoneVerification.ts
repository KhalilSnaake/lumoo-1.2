import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, errorMessage } from '../lib/http';
import { useAuth } from '../context/AuthContext';
import {
  apiGetPhoneVerificationRequired,
  apiSendPhoneVerificationCode,
  normalizeMaliPhone,
} from '../services/phone';

export type PhoneVerificationStatus = 'idle' | 'sending' | 'sent' | 'verifying' | 'verified';

const RESEND_SECONDS = 60;

export function tryNormalizeMaliPhone(phone: string): string | null {
  try {
    return normalizeMaliPhone(phone);
  } catch {
    return null;
  }
}

/**
 * Envoi d'un code WhatsApp puis saisie du code (même logique sur le site et le mobile).
 * `submit` reçoit le numéro normalisé et le code ; il renvoie false (ou un message) si le code est
 * faux, ou lève une erreur (ApiError : le message de l'API, ex. « Code incorrect. Il vous reste 3
 * essais. », est affiché près du champ). Changer le numéro remet l'étape à zéro.
 */
export function usePhoneCode(
  phone: string,
  submit: (normalizedPhone: string, code: string) => Promise<true | string>,
) {
  const [status, setStatus] = useState<PhoneVerificationStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const normalized = tryNormalizeMaliPhone(phone);

  const lastPhone = useRef<string | null>(normalized);
  useEffect(() => {
    if (lastPhone.current !== normalized) {
      lastPhone.current = normalized;
      setStatus('idle');
      setError(null);
      setCooldown(0);
    }
  }, [normalized]);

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
      setError(e instanceof ApiError ? (e.field('phone') ?? e.message) : errorMessage(e));
    }
  }, [normalized]);

  const verify = useCallback(
    async (code: string) => {
      if (!normalized) return;
      setError(null);
      setStatus('verifying');
      try {
        const res = await submit(normalized, code);
        if (res === true) {
          setStatus('verified');
        } else {
          setStatus('sent');
          setError(res);
        }
      } catch (e) {
        setStatus('sent');
        setError(e instanceof ApiError ? (e.field('code') ?? e.field('phone') ?? e.message) : errorMessage(e));
      }
    },
    [normalized, submit],
  );

  return { normalized, status, error, cooldown, sendCode, verify, setStatus };
}

/**
 * Étape « vérifier mon numéro » d'une commande (même logique sur le site et le mobile).
 *
 * - **Sans compte** : commander exige une connexion (POST /orders est sous auth côté API), donc la
 *   vérification est TOUJOURS exigée. Le code connecte le client (compte lié
 *   à son numéro, créé au besoin avec `name`) : la commande est rattachée à son compte et il la
 *   retrouve ensuite en se connectant avec son numéro.
 * - **Connecté** : exigée seulement si l'API le demande (PHONE_VERIFICATION_REQUIRED) ; le numéro
 *   vérifié du compte suffit.
 *
 * `canOrder` est vrai quand on peut passer commande avec ce numéro.
 */
export function usePhoneVerification(phone: string, options: { name?: string } = {}) {
  const { user, loginWithPhoneCode, verifyOwnPhone } = useAuth();
  const [signedIn, setSignedIn] = useState(false);
  const [configRequired, setConfigRequired] = useState<boolean | null>(null);
  const nameRef = useRef(options.name);
  nameRef.current = options.name;

  useEffect(() => {
    let alive = true;
    apiGetPhoneVerificationRequired().then((v) => {
      if (alive) setConfigRequired(v);
    });
    return () => {
      alive = false;
    };
  }, []);

  const guest = !user;
  const submit = useCallback(
    async (normalized: string, code: string): Promise<true | string> => {
      if (guest) {
        await loginWithPhoneCode(normalized, code, nameRef.current);
        setSignedIn(true);
        return true;
      }
      // Connecté : le code vérifie le numéro du compte (POST /auth/me/phone). Code faux : ApiError
      // 422 sur `code`, avec les essais restants dans le message.
      await verifyOwnPhone(normalized, code);
      return true;
    },
    [guest, loginWithPhoneCode, verifyOwnPhone],
  );

  const code = usePhoneCode(phone, submit);
  const { normalized } = code;

  // Numéro vérifié du compte connecté : rien à redemander.
  const accountPhoneVerified =
    !!user?.phoneVerified && !!normalized && tryNormalizeMaliPhone(user.phone) === normalized;

  // Connecté par ce code : la boîte reste affichée, à l'état « vérifié » (sinon elle disparaîtrait
  // sans message dès que la session existe).
  const required = guest || signedIn ? true : configRequired;

  const status: PhoneVerificationStatus = accountPhoneVerified ? 'verified' : code.status;

  return {
    required,
    /** Vrai si le code connectera le client (pas encore de session). */
    willSignIn: guest,
    /** Le client vient d'être connecté par ce code (afficher « vous êtes connecté »). */
    signedIn,
    status,
    error: code.error,
    cooldown: code.cooldown,
    canOrder: status === 'verified' || required === false,
    sendCode: code.sendCode,
    verify: code.verify,
  };
}
