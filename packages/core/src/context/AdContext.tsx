import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react';
import type { Ad, AdContextType } from '../types';
import { apiCreateAd, apiDeleteAd, apiGetAds, apiUpdateAd } from '../services/catalog';
import { errorMessage } from '../lib/http';
import { useAuth } from './AuthContext';

const AdContext = createContext<AdContextType | undefined>(undefined);

export function AdProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [ads, setAds] = useState<Ad[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Public : publicités actives. Admin : toutes, y compris désactivées.
  const fetchAds = useCallback(async () => {
    setLoading(true);
    try {
      setAds(await apiGetAds(isAdmin));
    } catch {
      // hors ligne : on garde les bannières affichées
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => { void fetchAds(); }, [fetchAds]);

  const addAd = useCallback(async (adData: Omit<Ad, 'id' | 'created_at'>) => {
    try {
      setError(null);
      const created = await apiCreateAd(adData);
      setAds((prev) => [created, ...prev]);
      return created;
    } catch (err) {
      setError(errorMessage(err));
      return null;
    }
  }, []);

  const updateAd = useCallback(async (id: string, updates: Partial<Ad>) => {
    try {
      setError(null);
      const updated = await apiUpdateAd(id, updates);
      setAds((prev) => prev.map((a) => (a.id === id ? updated : a)));
      return updated;
    } catch (err) {
      setError(errorMessage(err));
      return null;
    }
  }, []);

  const deleteAd = useCallback(async (id: string) => {
    try {
      setError(null);
      await apiDeleteAd(id);
      setAds((prev) => prev.filter((a) => a.id !== id));
      return true;
    } catch (err) {
      setError(errorMessage(err));
      return false;
    }
  }, []);

  return (
    <AdContext.Provider value={{ ads, loading, error, fetchAds, addAd, updateAd, deleteAd }}>
      {children}
    </AdContext.Provider>
  );
}

export function useAds() {
  const ctx = useContext(AdContext);
  if (!ctx) throw new Error('useAds must be used within AdProvider');
  return ctx;
}
