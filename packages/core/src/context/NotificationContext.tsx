import { createContext, useContext, useState, useCallback, useEffect, useRef, type ReactNode } from 'react';
import type { Notification, NotificationContextType } from '../types/notifications';
import { useAuth } from './AuthContext';
import {
  apiDeleteNotification, apiGetNotifications, apiMarkAllNotificationsRead, apiMarkNotificationRead,
} from '../services/notifications';

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

// Les notifications sont créées uniquement par l'API (changement de statut, nouvelle commande…).
// En attendant le temps réel (WebSocket, Laravel Reverb), on interroge l'API à intervalle régulier,
// et seulement quand l'écran est visible pour économiser la data.
const POLL_INTERVAL_MS = 30_000;

// Petit son de notification (Web Audio). Sans effet là où AudioContext n'existe pas (mobile).
const playNotificationSound = () => {
  try {
    const AudioCtx: typeof AudioContext | undefined =
      typeof AudioContext !== 'undefined' ? AudioContext : undefined;
    if (!AudioCtx) return;
    const audioContext = new AudioCtx();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(587.33, audioContext.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(880.0, audioContext.currentTime + 0.1);
    gainNode.gain.setValueAtTime(0.1, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.3);
  } catch {
    // silencieux
  }
};

const isScreenVisible = () => typeof document === 'undefined' || document.visibilityState !== 'hidden';

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const { user } = useAuth();
  const knownIds = useRef<Set<string> | null>(null);

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const list = await apiGetNotifications();
      // Son uniquement pour les nouvelles notifications non lues (pas au premier chargement).
      if (knownIds.current && list.some((n) => !n.read && !knownIds.current!.has(n.id))) {
        playNotificationSound();
      }
      knownIds.current = new Set(list.map((n) => n.id));
      setNotifications(list);
    } catch {
      // hors ligne : on garde la liste affichée
    }
  }, [user]);

  useEffect(() => {
    knownIds.current = null;
    if (!user) { setNotifications([]); return; }
    void fetchNotifications();
    const timer = setInterval(() => { if (isScreenVisible()) void fetchNotifications(); }, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [user, fetchNotifications]);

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

  return (
    <NotificationContext.Provider value={{
      notifications, unreadCount, fetchNotifications, markAsRead, markAllAsRead, deleteNotification,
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
