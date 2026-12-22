import { getConfig } from './config';
import { getToken } from './tokenStore';

// Client HTTP unique vers l'API Laravel (/api/v1). Tout le front passe par ici :
// aucun composant ne parle directement à une base de données.

export type FieldErrors = Record<string, string[]>;

export class ApiError extends Error {
  readonly status: number;
  /** Erreurs par champ renvoyées par la validation Laravel (HTTP 422). */
  readonly fieldErrors: FieldErrors;

  constructor(status: number, message: string, fieldErrors: FieldErrors = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }

  /** Premier message d'erreur d'un champ, pratique pour l'afficher sous le champ. */
  field(name: string): string | undefined {
    return this.fieldErrors[name]?.[0];
  }

  get isNetworkError(): boolean {
    return this.status === 0;
  }
}

const DEFAULT_MESSAGES: Record<number, string> = {
  0: 'Impossible de joindre Lumoo. Vérifiez votre connexion Internet, ou réessayez dans un instant.',
  400: 'Requête invalide.',
  401: 'Votre session a expiré. Reconnectez-vous.',
  403: "Vous n'avez pas l'autorisation d'effectuer cette action.",
  404: 'Élément introuvable.',
  409: 'Cette action est en conflit avec une modification récente. Rechargez la page.',
  413: 'Fichier trop volumineux.',
  419: 'Votre session a expiré. Rechargez la page.',
  422: 'Certaines informations sont invalides.',
  423: 'Votre compte est bloqué. Contactez un administrateur.',
  429: 'Trop de tentatives. Patientez un instant avant de réessayer.',
  500: 'Erreur du serveur. Réessayez dans quelques instants.',
  502: 'Lumoo est momentanément indisponible. Réessayez dans quelques instants.',
  503: 'Lumoo est momentanément indisponible. Réessayez dans quelques instants.',
  504: 'Lumoo met trop de temps à répondre. Réessayez dans quelques instants.',
};

function defaultMessage(status: number): string {
  return DEFAULT_MESSAGES[status] ?? (status >= 500 ? DEFAULT_MESSAGES[500] : 'Une erreur est survenue.');
}

// ─── Session expirée : les contextes s'abonnent pour vider l'utilisateur courant ───
type Listener = () => void;
const unauthorizedListeners = new Set<Listener>();
export function onUnauthorized(listener: Listener): () => void {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}

// ─── Joignabilité de l'API ───
// « Injoignable » = pas de réponse du tout (réseau coupé, serveur éteint, délai dépassé) ou
// passerelle en panne (502/503/504), après les nouvelles tentatives. Toute autre réponse, même
// une erreur 4xx, prouve que le serveur répond. Les écrans s'abonnent (useApiStatus) pour
// afficher un message clair au lieu d'une page vide.
type ReachabilityListener = (reachable: boolean) => void;
const reachabilityListeners = new Set<ReachabilityListener>();
let apiReachable = true;

function setApiReachable(reachable: boolean): void {
  if (reachable === apiReachable) return;
  apiReachable = reachable;
  reachabilityListeners.forEach((l) => l(reachable));
}

export function isApiReachable(): boolean {
  return apiReachable;
}

export function onApiReachability(listener: ReachabilityListener): () => void {
  reachabilityListeners.add(listener);
  return () => reachabilityListeners.delete(listener);
}

// ─── CSRF (mode cookie) ───
function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

let csrfPromise: Promise<void> | null = null;
async function ensureCsrfCookie(force = false): Promise<void> {
  if (!force && readCookie(getConfig().csrfCookie)) return;
  if (!csrfPromise) {
    const { apiUrl } = getConfig();
    csrfPromise = fetch(`${apiUrl}/sanctum/csrf-cookie`, {
      credentials: 'include',
      headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
    })
      .then(() => undefined)
      .finally(() => { csrfPromise = null; });
  }
  return csrfPromise;
}

// ─── Requête ───
type Query = Record<string, string | number | boolean | null | undefined>;

export interface RequestOptions {
  query?: Query;
  body?: unknown;
  signal?: AbortSignal;
  /** Nombre de nouvelles tentatives sur erreur réseau (GET uniquement). Défaut : 2. */
  retries?: number;
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

const RETRYABLE_STATUS = new Set([0, 502, 503, 504]);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function buildUrl(path: string, query?: Query): string {
  const { apiUrl } = getConfig();
  const url = `${apiUrl}/api/v1${path.startsWith('/') ? path : `/${path}`}`;
  if (!query) return url;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== '') params.append(k, String(v));
  }
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

async function send<T>(method: Method, path: string, opts: RequestOptions = {}, csrfRetried = false): Promise<T> {
  const cfg = getConfig();
  const isForm = typeof FormData !== 'undefined' && opts.body instanceof FormData;

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  };
  if (opts.body !== undefined && !isForm) headers['Content-Type'] = 'application/json';

  if (cfg.authMode === 'cookie') {
    if (method !== 'GET') {
      await ensureCsrfCookie();
      const xsrf = readCookie(cfg.csrfCookie);
      if (xsrf) headers['X-XSRF-TOKEN'] = xsrf;
    }
  } else {
    const token = await getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const maxRetries = method === 'GET' ? (opts.retries ?? 2) : 0;

  for (let attempt = 0; ; attempt++) {
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, cfg.timeoutMs);
    const onAbort = () => controller.abort();
    opts.signal?.addEventListener('abort', onAbort);

    let response: Response;
    try {
      response = await fetch(buildUrl(path, opts.query), {
        method,
        headers,
        body: opts.body === undefined ? undefined : isForm ? (opts.body as FormData) : JSON.stringify(opts.body),
        credentials: cfg.authMode === 'cookie' ? 'include' : 'omit',
        signal: controller.signal,
      });
    } catch (err) {
      clearTimeout(timer);
      opts.signal?.removeEventListener('abort', onAbort);
      if (opts.signal?.aborted) throw err; // annulation volontaire : on ne masque pas
      // Pas de nouvel essai après un délai dépassé : le serveur est déjà surchargé, renvoyer la même
      // demande ne ferait qu'allonger sa file. On réessaie seulement une coupure réseau franche.
      if (attempt < maxRetries && !timedOut) { await sleep(500 * 3 ** attempt); continue; }
      setApiReachable(false);
      throw new ApiError(0, defaultMessage(0));
    }
    clearTimeout(timer);
    opts.signal?.removeEventListener('abort', onAbort);

    if (RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
      await sleep(500 * 3 ** attempt);
      continue;
    }
    setApiReachable(!RETRYABLE_STATUS.has(response.status));

    // Jeton CSRF expiré : on en redemande un et on rejoue la requête une seule fois.
    if (response.status === 419 && cfg.authMode === 'cookie' && !csrfRetried) {
      await ensureCsrfCookie(true);
      return send<T>(method, path, opts, true);
    }

    if (response.status === 204) return undefined as T;

    const payload = await response.json().catch(() => null);

    if (!response.ok) {
      if (response.status === 401) unauthorizedListeners.forEach((l) => l());
      const message =
        response.status === 422 || response.status === 423
          ? payload?.message || defaultMessage(response.status)
          : response.status >= 500
            ? defaultMessage(response.status) // jamais de détail technique du serveur à l'écran
            : response.status === 429 && /too many/i.test(payload?.message ?? '')
              ? defaultMessage(429) // ancienne API : « Too Many Attempts. » en anglais
              : payload?.message || defaultMessage(response.status);
      throw new ApiError(response.status, message, payload?.errors ?? {});
    }

    return payload as T;
  }
}

export const http = {
  get: <T>(path: string, opts?: Omit<RequestOptions, 'body'>) => send<T>('GET', path, opts),
  post: <T>(path: string, body?: unknown, opts?: RequestOptions) => send<T>('POST', path, { ...opts, body }),
  put: <T>(path: string, body?: unknown, opts?: RequestOptions) => send<T>('PUT', path, { ...opts, body }),
  patch: <T>(path: string, body?: unknown, opts?: RequestOptions) => send<T>('PATCH', path, { ...opts, body }),
  delete: <T = void>(path: string, opts?: RequestOptions) => send<T>('DELETE', path, opts),
};

// ─── Formats de réponse Laravel ───

/** Ressource API Laravel : { data: T } */
export interface Wrapped<T> { data: T }

/** Collection paginée Laravel : { data: T[], meta: {...} } */
export interface Paginated<T> {
  data: T[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
}

/** Message d'erreur lisible pour un toast, quel que soit le type d'erreur. */
export function errorMessage(err: unknown, fallback = 'Une erreur est survenue.'): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}
