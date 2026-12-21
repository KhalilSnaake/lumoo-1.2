import { Bell, Bike, CheckCheck, Mail, Package, RefreshCw, Trash2, Volume2, VolumeX, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useNotifications } from '@lumoo/core';
import type { Notification, NotificationType } from '@lumoo/core';
import { useModalDialog } from '../hooks/useModalDialog';
import { cn } from '../utils/cn';

interface NotificationMenuProps {
  onClose: () => void;
  onNavigate: (orderId: string) => void;
}

const typeIcons: Record<NotificationType, LucideIcon> = {
  new_order: Package,
  assignment: Bike,
  status_change: RefreshCw,
  general: Bell,
  new_message: Mail,
};

const fmtDate = (d: string) => {
  const date = new Date(d);
  const diff = (Date.now() - date.getTime()) / 1000;
  if (diff < 60) return "À l'instant";
  if (diff < 3600) return `Il y a ${Math.floor(diff / 60)} min`;
  return date.toLocaleDateString('fr-FR', { hour: '2-digit', minute: '2-digit' });
};

export default function NotificationMenu({ onClose, onNavigate }: NotificationMenuProps) {
  const {
    notifications, unreadCount, markAsRead, markAllAsRead, deleteNotification, soundEnabled, setSoundEnabled,
  } = useNotifications();
  const ref = useModalDialog<HTMLDivElement>(true, onClose);

  const open = (n: Notification) => {
    if (!n.read) void markAsRead(n.id);
    if (n.orderId) onNavigate(n.orderId);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-end sm:p-4">
      <div aria-hidden="true" className="absolute inset-0 bg-ink/40" onClick={onClose} />
      <div ref={ref} role="dialog" aria-modal="true" aria-label="Notifications" tabIndex={-1} className="relative flex h-full w-full animate-slide-in flex-col overflow-hidden bg-white text-ink shadow-2xl sm:h-[600px] sm:max-h-full sm:w-[400px] sm:rounded-2xl">
        <header className="flex items-center gap-1 border-b border-line py-2 pl-5 pr-2">
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-extrabold">Notifications</h2>
            {unreadCount > 0 && <p className="text-sm text-ink-soft">{unreadCount} non lue{unreadCount > 1 ? 's' : ''}</p>}
          </div>
          {unreadCount > 0 && (
            <button type="button" onClick={() => void markAllAsRead()} className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-sm font-bold text-primary transition-colors hover:bg-primary-soft">
              <CheckCheck aria-hidden="true" className="h-[18px] w-[18px]" /> Tout lire
            </button>
          )}
          <button type="button" onClick={onClose} aria-label="Fermer les notifications" className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-slate-100">
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </header>

        {notifications.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-20 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-ink-soft"><Bell aria-hidden="true" className="h-6 w-6" /></span>
            <p className="mt-3 font-bold">Aucune notification</p>
          </div>
        ) : (
          <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto">
            {notifications.map((n) => {
              const Icon = typeIcons[n.type] ?? Bell;
              return (
                <li key={n.id} className={cn('flex items-start gap-1 pr-2', !n.read && 'bg-primary-soft/60')}>
                  <button type="button" onClick={() => open(n)} className="flex min-w-0 flex-1 cursor-pointer gap-3 py-3.5 pl-5 text-left transition-colors hover:bg-slate-50">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary"><Icon aria-hidden="true" className="h-[18px] w-[18px]" /></span>
                    <span className="min-w-0 flex-1">
                      <span className={cn('block text-sm leading-snug', n.read ? 'font-semibold' : 'font-extrabold')}>
                        {n.title}{!n.read && <span className="sr-only"> (non lue)</span>}
                      </span>
                      <span className="mt-0.5 line-clamp-2 block text-sm text-ink-soft">{n.message}</span>
                      <span className="mt-1 block text-xs text-ink-soft">{fmtDate(n.createdAt)}</span>
                    </span>
                  </button>
                  <button type="button" onClick={() => void deleteNotification(n.id)} aria-label={`Supprimer la notification « ${n.title} »`} className="mt-2 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-ink-soft transition-colors hover:bg-red-50 hover:text-error">
                    <Trash2 aria-hidden="true" className="h-[18px] w-[18px]" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <footer className="flex items-center gap-3 border-t border-line py-2 pl-5 pr-3">
          {soundEnabled
            ? <Volume2 aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />
            : <VolumeX aria-hidden="true" className="h-5 w-5 shrink-0 text-ink-soft" />}
          <span id="notif-sound-label" className="min-w-0 flex-1 text-sm font-bold">
            Son des notifications
            <span className="block text-xs font-medium text-ink-soft">{soundEnabled ? 'Activé sur cet appareil' : 'Coupé sur cet appareil'}</span>
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={soundEnabled}
            aria-labelledby="notif-sound-label"
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="flex h-11 w-14 shrink-0 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span className={cn('relative h-7 w-12 rounded-full transition-colors duration-200', soundEnabled ? 'bg-primary' : 'bg-slate-300')}>
              <span className={cn('absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 motion-reduce:transition-none', soundEnabled && 'translate-x-5')} />
            </span>
          </button>
        </footer>
      </div>
    </div>
  );
}
