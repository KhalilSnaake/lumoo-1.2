import { createContext, useContext, useState, useEffect, useCallback, useRef, type ReactNode } from 'react';
import {
  useAuth,
  apiGetContactMessages,
  apiSetContactMessageRead,
  apiReplyContactMessage,
  apiDeleteContactMessage,
  errorMessage,
} from '@lumoo/core';
import type { ContactMessage } from '@lumoo/core';
import { useToast } from './ToastContext';

type ContactMessagesContextType = {
  messages: ContactMessage[];
  unreadCount: number;
  loading: boolean;
  refreshMessages: () => Promise<void>;
  markAsRead: (messageId: string) => Promise<void>;
  markAsUnread: (messageId: string) => Promise<void>;
  sendReply: (messageId: string, response: string) => Promise<void>;
  deleteMessage: (messageId: string) => Promise<void>;
};

const ContactMessagesContext = createContext<ContactMessagesContextType | undefined>(undefined);

// Nouveaux messages vérifiés toutes les 30 s (en attendant le temps réel côté API).
const POLL_INTERVAL_MS = 30_000;

// Messages du formulaire de contact : réservés à l'admin (l'API refuse les autres rôles).
export function ContactMessagesProvider({ children }: { children: ReactNode }) {
  const { isAdmin } = useAuth();
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const { showToast } = useToast();
  const knownIds = useRef<Set<string> | null>(null);

  const fetchMessages = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const list = await apiGetContactMessages();
      if (knownIds.current && list.some((m) => !knownIds.current!.has(m.id))) {
        showToast('Nouveau message reçu.', 'info');
      }
      knownIds.current = new Set(list.map((m) => m.id));
      setMessages(list);
    } catch (err) {
      if (!silent) showToast(errorMessage(err, 'Impossible de charger les messages.'), 'error');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    knownIds.current = null;
    if (!isAdmin) { setMessages([]); return; }
    void fetchMessages();
    const timer = setInterval(() => {
      if (document.visibilityState !== 'hidden') void fetchMessages(true);
    }, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [isAdmin, fetchMessages]);

  const setRead = async (messageId: string, read: boolean) => {
    await apiSetContactMessageRead(messageId, read);
    setMessages((prev) => prev.map((msg) => (msg.id === messageId ? { ...msg, is_read: read } : msg)));
  };

  const sendReply = async (messageId: string, response: string) => {
    const updated = await apiReplyContactMessage(messageId, response);
    setMessages((prev) => prev.map((msg) => (msg.id === messageId ? updated : msg)));
  };

  const deleteMessage = async (messageId: string) => {
    await apiDeleteContactMessage(messageId);
    setMessages((prev) => prev.filter((msg) => msg.id !== messageId));
  };

  const unreadCount = messages.filter((msg) => !msg.is_read).length;

  return (
    <ContactMessagesContext.Provider
      value={{
        messages,
        unreadCount,
        loading,
        refreshMessages: () => fetchMessages(),
        markAsRead: (id) => setRead(id, true),
        markAsUnread: (id) => setRead(id, false),
        sendReply,
        deleteMessage,
      }}
    >
      {children}
    </ContactMessagesContext.Provider>
  );
}

export function useContactMessages() {
  const context = useContext(ContactMessagesContext);
  if (context === undefined) {
    throw new Error('useContactMessages must be used within a ContactMessagesProvider');
  }
  return context;
}
