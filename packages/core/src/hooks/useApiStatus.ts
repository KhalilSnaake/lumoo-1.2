import { useCallback, useEffect, useRef, useState } from 'react';
import { http, isApiReachable, onApiReachability } from '../lib/http';

/** Nouvelle tentative automatique pendant une coupure (écran visible seulement : data chère). */
const AUTO_RETRY_MS = 15_000;

const browserOnline = () => typeof navigator === 'undefined' || navigator.onLine !== false;
const screenVisible = () => typeof document === 'undefined' || document.visibilityState !== 'hidden';
const canListen = () => typeof window !== 'undefined' && typeof window.addEventListener === 'function';

export interface ApiStatus {
  /** L'API répond (dernière requête). */
  reachable: boolean;
  /** Le navigateur se croit connecté à Internet (toujours `true` sur le téléphone). */
  online: boolean;
  /** Une vérification est en cours (bouton « Réessayer »). */
  checking: boolean;
  /** Relance une petite requête pour savoir si le serveur répond de nouveau. */
  retry: () => Promise<void>;
}

/**
 * État de la connexion au serveur, pour afficher « Serveur injoignable » / « Vous êtes hors ligne ».
 * Pendant une coupure, réessaie seul toutes les 15 s et dès que le réseau revient ;
 * `onRecover` est appelé au retour (recharger les données qui n'ont pas pu arriver).
 */
export function useApiStatus(onRecover?: () => void): ApiStatus {
  const [reachable, setReachable] = useState(isApiReachable);
  const [online, setOnline] = useState(browserOnline);
  const [checking, setChecking] = useState(false);
  const recoverRef = useRef(onRecover);
  recoverRef.current = onRecover;

  const inFlight = useRef(false);
  const retry = useCallback(async () => {
    if (inFlight.current) return; // une seule vérification à la fois (bouton + minuterie + retour du réseau)
    inFlight.current = true;
    setChecking(true);
    try {
      // Requête publique et légère ; son résultat met à jour la joignabilité (lib/http).
      await http.get('/categories', { retries: 0 });
    } catch {
      // toujours injoignable : le message reste affiché
    } finally {
      inFlight.current = false;
      setChecking(false);
    }
  }, []);

  useEffect(() => onApiReachability((ok) => {
    setReachable(ok);
    if (ok) recoverRef.current?.();
  }), []);

  useEffect(() => {
    if (!canListen()) return;
    const goOnline = () => { setOnline(true); void retry(); };
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, [retry]);

  useEffect(() => {
    if (reachable) return;
    const timer = setInterval(() => { if (screenVisible()) void retry(); }, AUTO_RETRY_MS);
    return () => clearInterval(timer);
  }, [reachable, retry]);

  return { reachable, online, checking, retry };
}
