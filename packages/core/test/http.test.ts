import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { __resetConfigForTests, initCore } from '../src/lib/config';
import { ApiError, http, onUnauthorized } from '../src/lib/http';
import { __resetTokenCacheForTests, setToken } from '../src/lib/tokenStore';

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: async (k: string) => map.get(k) ?? null,
    setItem: async (k: string, v: string) => { map.set(k, v); },
    removeItem: async (k: string) => { map.delete(k); },
  };
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('client HTTP', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    __resetConfigForTests();
    __resetTokenCacheForTests();
    initCore({ apiUrl: 'http://api.test/', authMode: 'token', storage: memoryStorage(), timeoutMs: 1000 });
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("refuse de fonctionner avant initCore()", async () => {
    __resetConfigForTests();
    await expect(http.get('/products')).rejects.toThrow(/initCore/);
  });

  it('construit l’URL /api/v1 avec les paramètres non vides et envoie le jeton', async () => {
    await setToken('abc123');
    fetchMock.mockResolvedValue(jsonResponse(200, { data: [] }));

    await http.get('/products', { query: { page: 2, search: '', category_id: undefined } });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://api.test/api/v1/products?page=2');
    expect(init.headers.Authorization).toBe('Bearer abc123');
    expect(init.headers.Accept).toBe('application/json');
  });

  it('transforme une erreur de validation 422 en ApiError avec les erreurs par champ', async () => {
    fetchMock.mockResolvedValue(jsonResponse(422, {
      message: 'Le téléphone est invalide.',
      errors: { phone: ['Le téléphone est invalide.'] },
    }));

    const err = await http.post<never>('/orders', {}).catch((e: unknown) => e as ApiError);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(422);
    expect(err.field('phone')).toBe('Le téléphone est invalide.');
  });

  it("n'affiche jamais le détail technique d'une erreur 500", async () => {
    fetchMock.mockResolvedValue(jsonResponse(500, { message: 'SQLSTATE[42P01]: table inconnue' }));
    const err = await http.post<never>('/orders', {}).catch((e: unknown) => e as ApiError);
    expect(err.message).not.toMatch(/SQLSTATE/);
  });

  it('prévient les abonnés quand la session a expiré (401)', async () => {
    const listener = vi.fn();
    const off = onUnauthorized(listener);
    fetchMock.mockResolvedValue(jsonResponse(401, { message: 'Unauthenticated.' }));

    await http.get('/auth/me', { retries: 0 }).catch(() => undefined);
    expect(listener).toHaveBeenCalledOnce();
    off();
  });

  it('réessaie un GET après une coupure réseau, mais jamais un POST', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { data: [] }));
    await expect(http.get('/products', { retries: 1 })).resolves.toEqual({ data: [] });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    fetchMock.mockReset();
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));
    const err = await http.post<never>('/orders', {}).catch((e: unknown) => e as ApiError);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.isNetworkError).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('renvoie undefined pour une réponse 204', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await expect(http.delete('/admin/products/1')).resolves.toBeUndefined();
  });
});
