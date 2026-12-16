import { useRef } from 'react';
import { X } from 'lucide-react';
import { useModalDialog } from '../hooks/useModalDialog';
import AuthPage from './AuthPage';

/**
 * Fenêtre de connexion / inscription : vraie fenêtre modale (role="dialog", aria-modal, focus
 * gardé dedans, Échap pour fermer, focus rendu à l'élément qui l'a ouverte).
 */
export default function AuthDialog({ onClose }: { onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useModalDialog<HTMLDivElement>(true, onClose, closeRef);

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Connexion à Lumoo"
        tabIndex={-1}
        className="hide-scrollbar relative w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl shadow-2xl animate-slide-up motion-reduce:animate-none focus:outline-none"
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Fermer la fenêtre de connexion"
          title="Fermer"
          className="absolute top-3 right-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/90 backdrop-blur-sm transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600"
        >
          <X size={20} className="text-gray-700" aria-hidden="true" />
        </button>
        <AuthPage />
      </div>
    </div>
  );
}
