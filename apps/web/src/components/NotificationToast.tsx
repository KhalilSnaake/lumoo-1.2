import { useEffect } from 'react';
import { Bell, X } from 'lucide-react';
import { useNotifications, type Notification } from '@lumoo/core';

const SHOW_MS = 8000;

/**
 * Bandeau « nouvelle notification » : le titre de chaque notification qui arrive pendant la visite
 * s'affiche par-dessus tout (même une fenêtre ouverte), avec le son Lumoo joué par le contexte.
 * Disparaît seul après 8 s ; un appui l'ouvre.
 */
export default function NotificationToast({ onOpen }: { onOpen: (n: Notification) => void }) {
  const { incoming, dismissIncoming } = useNotifications();

  useEffect(() => {
    if (!incoming) return;
    const t = setTimeout(dismissIncoming, SHOW_MS);
    return () => clearTimeout(t);
  }, [incoming, dismissIncoming]);

  return (
    // Zone annoncée par les lecteurs d'écran, présente en permanence pour que l'annonce soit lue.
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-3 top-3 z-[120] flex justify-center sm:inset-x-auto sm:right-4 sm:top-4 sm:justify-end">
      {incoming && (
        <div
          key={incoming.id}
          className="pointer-events-auto flex w-full max-w-sm animate-slide-up items-start gap-2 rounded-[18px] border border-line bg-white p-2 shadow-lift motion-reduce:animate-none"
        >
          <button
            type="button"
            onClick={() => { onOpen(incoming); dismissIncoming(); }}
            className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-start gap-3 rounded-[14px] p-1.5 text-left transition-colors duration-200 hover:bg-cream"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-white">
              <Bell aria-hidden="true" className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-bold uppercase tracking-wide text-primary">Nouvelle notification</span>
              <span className="block text-[0.9375rem] font-extrabold leading-snug text-ink">{incoming.title}</span>
              {incoming.message && <span className="mt-0.5 line-clamp-2 block text-sm text-ink-soft">{incoming.message}</span>}
            </span>
          </button>
          <button
            type="button"
            onClick={dismissIncoming}
            aria-label="Fermer la notification"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-soft transition-colors duration-200 hover:bg-cream hover:text-ink"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>
      )}
    </div>
  );
}
