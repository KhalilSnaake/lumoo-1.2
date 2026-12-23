import { createContext, useContext, useState, useCallback, useEffect, useRef, type ReactNode } from 'react';
import type { Notification, NotificationContextType } from '../types/notifications';
import { useAuth } from './AuthContext';
import {
  apiDeleteNotification, apiGetNotifications, apiMarkAllNotificationsRead, apiMarkNotificationRead,
} from '../services/notifications';
import {
  isNotificationSoundEnabled, playNotificationSound, primeNotificationSound, setNotificationSoundEnabled,
} from '../utils/notificationSound';

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

// Les notifications sont créées uniquement par l'API (changement de statut, nouvelle commande…).
// En attendant le temps réel (WebSocket, Laravel Reverb), on interroge l'API à intervalle régulier,
// et seulement quand l'écran est visible pour économiser la data.
// La console (pollWhenHidden) continue onglet caché : une nouvelle commande doit sonner
// même quand l'admin travaille dans un autre onglet.
const POLL_INTERVAL_MS = 30_000;

const isScreenVisible = () => typeof document === 'undefined' || document.visibilityState !== 'hidden';

export function NotificationProvider({ children, pollWhenHidden = false }: { children: ReactNode; pollWhenHidden?: boolean }) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [soundEnabled, setSoundEnabledState] = useState(isNotificationSoundEnabled);
  // Dernière notification arrivée pendant la visite : affichée en bandeau (titre) par chaque appli.
  const [incoming, setIncoming] = useState<Notification | null>(null);
  const { user } = useAuth();
  const knownIds = useRef<Set<string> | null>(null);

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const list = await apiGetNotifications();
      // Son et bandeau uniquement pour les nouvelles notifications non lues (pas au premier chargement).
      const fresh = knownIds.current ? list.filter((n) => !n.read && !knownIds.current!.has(n.id)) : [];
      if (fresh.length > 0) {
        playNotificationSound();
        setIncoming(fresh[0]);
      }
      knownIds.current = new Set(list.map((n) => n.id));
      setNotifications(list);
    } catch {
      // hors ligne : on garde la liste affichée
    }
  }, [user]);

  useEffect(() => {
    knownIds.current = null;
    setIncoming(null);
    if (!user) { setNotifications([]); return; }
    void fetchNotifications();
    const timer = setInterval(() => { if (pollWhenHidden || isScreenVisible()) void fetchNotifications(); }, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [user, fetchNotifications, pollWhenHidden]);

  // Débloque le son au premier geste (règle des navigateurs).
  useEffect(() => (user ? primeNotificationSound() : undefined), [user]);

  const setSoundEnabled = useCallback((enabled: boolean) => {
    setNotificationSoundEnabled(enabled);
    setSoundEnabledState(enabled);
    if (enabled) playNotificationSound(true); // la personne entend ce qu'elle active
  }, []);

  const markAsRead = useCallback(async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    try { await apiMarkNotificationRead(id); } catch { /* resynchronisé au prochain rafraîchissement */ }
  }, []);

  const markAllAsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    try { await apiMarkAllNotificationsRead(); } catch { /* idem */ }
  }, []);

  const deleteNotification = useCallback(async (id: string) => {
    try {
      await apiDeleteNotification(id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      return true;
    } catch {
      return false;
    }
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const dismissIncoming = useCallback(() => setIncoming(null), []);

  return (
    <NotificationContext.Provider value={{
      notifications, unreadCount, fetchNotifications, markAsRead, markAllAsRead, deleteNotification,
      soundEnabled, setSoundEnabled, incoming, dismissIncoming,
    }}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications must be used within NotificationProvider');
  return ctx;
}
