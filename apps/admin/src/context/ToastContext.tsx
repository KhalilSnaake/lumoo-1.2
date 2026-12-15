import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';

export interface Toast {
  id: number;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface ToastContextType {
  toasts: Toast[];
  showToast: (message: string, type?: Toast['type']) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

let toastId = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = useCallback((message: string, type: Toast['type'] = 'success') => {
    const id = ++toastId;
    // Un seul message à la fois : le nouveau remplace l'ancien (pas de pile qui masque la page).
    setToasts([{ id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3000);
  }, []);

  return (
    <ToastContext.Provider value={{ toasts, showToast }}>
      {children}
      {/* Mobile : en bas, au-dessus de la barre du panier. Ordinateur : en haut à droite, sous l'en-tête. */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-[calc(96px+env(safe-area-inset-bottom))] z-[60] flex flex-col items-center gap-2 lg:inset-x-auto lg:bottom-auto lg:right-6 lg:top-[96px] lg:items-end"
      >
        {toasts.map(toast => (
          <div
            key={toast.id}
            role={toast.type === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto flex max-w-sm animate-slide-up items-center gap-2.5 rounded-[14px] px-4 py-3 text-[0.9375rem] font-semibold text-white shadow-lift ${
              toast.type === 'success' ? 'bg-primary' :
              toast.type === 'error' ? 'bg-error' :
              'bg-ink'
            }`}
          >
            {toast.type === 'success' ? <CheckCircle2 aria-hidden="true" className="h-5 w-5 shrink-0 text-brand-lime" />
              : toast.type === 'error' ? <AlertCircle aria-hidden="true" className="h-5 w-5 shrink-0" />
              : <Info aria-hidden="true" className="h-5 w-5 shrink-0" />}
            <span>{toast.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within ToastProvider');
  return context;
}
