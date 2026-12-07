import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { __resetConfigForTests, initCore } from '../src/lib/config';
import { __resetTokenCacheForTests } from '../src/lib/tokenStore';
import { apiLogin, apiLogout } from '../src/services/auth';

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: async (k: string) => map.get(k) ?? null,
    setItem: async (k: string, v: string) => { map.set(k, v); },
    removeItem: async (k: string) => { map.delete(k); },
  };
}

const USER = { id: 1, name: 'Awa Traoré', email: 'awa@example.com', phone: '+22370112233', role: 'client' };

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

describe('preuve « appareil connu » (mobile)', () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  let storage: ReturnType<typeof memoryStorage>;

  beforeEach(() => {
    __resetConfigForTests();
    __resetTokenCacheForTests();
    storage = memoryStorage();
    initCore({ apiUrl: 'http://api.test/', authMode: 'token', storage, timeoutMs: 1000 });
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('est gardée après la connexion, conservée à la déconnexion et renvoyée au login suivant', async () => {
    fetchMock.mockResolvedValueOnce(json(200, { user: USER, token: 't1', device_trust: 'preuve-1' }));
    await apiLogin('awa@example.com', 'Motdepasse1');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).not.toHaveProperty('device_trust');

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await apiLogout();
    expect(storage.map.get('lumoo.device_trust')).toBe('preuve-1');

    fetchMock.mockResolvedValueOnce(json(200, { user: USER, token: 't2', device_trust: 'preuve-2' }));
    await apiLogin('awa@example.com', 'Motdepasse1');
    expect(JSON.parse(fetchMock.mock.calls[2][1].body).device_trust).toBe('preuve-1');
    expect(storage.map.get('lumoo.device_trust')).toBe('preuve-2');
  });

  it("n'est jamais envoyée par le site (mode cookie)", async () => {
    __resetConfigForTests();
    initCore({ apiUrl: 'http://api.test/', authMode: 'cookie', storage, timeoutMs: 1000 });
    await storage.setItem('lumoo.device_trust', 'preuve-1');
    fetchMock.mockResolvedValue(json(200, { user: USER }));

    await apiLogin('awa@example.com', 'Motdepasse1');

    const calls = fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/auth/login'));
    expect(JSON.parse(calls[0][1].body)).not.toHaveProperty('device_trust');
  });
});
