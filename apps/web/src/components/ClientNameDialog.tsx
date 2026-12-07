import { useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useAuth, errorMessage } from '@lumoo/core';
import { useModalDialog } from '../hooks/useModalDialog';
import { useToast } from '../context/ToastContext';

/**
 * Après la première connexion par code WhatsApp, le compte s'appelle « Client Lumoo » :
 * on demande son prénom et son nom au client (enregistrés ensemble dans `name`) (utile au livreur et sur les commandes). « Plus tard » ferme la
 * fenêtre jusqu'à la prochaine visite ; le nom se change aussi dans « Mon compte ».
 */
export default function ClientNameDialog({ onClose }: { onClose: () => void }) {
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useModalDialog<HTMLDivElement>(true, onClose, inputRef);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<{ first?: string; last?: string; form?: string }>({});

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const first = firstName.trim().replace(/\s+/g, ' ');
    const last = lastName.trim().replace(/\s+/g, ' ');
    const local: typeof errors = {};
    if (first.length < 2) local.first = 'Entrez votre prénom (2 lettres au moins).';
    if (last.length < 2) local.last = 'Entrez votre nom (2 lettres au moins).';
    setErrors(local);
    if (local.first || local.last) {
      (local.first ? inputRef.current : document.getElementById('client-last-name'))?.focus();
      return;
    }
    const value = `${first} ${last}`;
    setSaving(true);
    try {
      await updateUser(user.id, { name: value });
      showToast(`Merci ${first} !`);
      onClose();
    } catch (err) {
      setErrors({ form: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" aria-hidden="true" />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="client-name-title"
        tabIndex={-1}
        className="relative w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl animate-slide-up motion-reduce:animate-none focus:outline-none"
      >
        <form onSubmit={save} className="space-y-4">
          <div>
            <h2 id="client-name-title" className="text-xl font-extrabold text-gray-900">Bienvenue sur Lumoo !</h2>
            <p className="mt-1 text-sm text-gray-600">Votre compte est créé. Indiquez votre prénom et votre nom : le livreur saura qui demander.</p>
          </div>
          <div>
            <label htmlFor="client-first-name" className="mb-1.5 block text-sm font-semibold text-gray-700">Prénom</label>
            <input
              ref={inputRef}
              id="client-first-name"
              value={firstName}
              onChange={e => { setFirstName(e.target.value); setErrors(({ first: _, ...rest }) => rest); }}
              placeholder="Ex : Aminata"
              autoComplete="given-name"
              autoCapitalize="words"
              maxLength={60}
              aria-invalid={errors.first ? true : undefined}
              aria-describedby={errors.first ? 'client-first-name-error' : undefined}
              className={`w-full min-h-11 rounded-xl border ${errors.first ? 'border-red-600' : 'border-gray-200'} bg-gray-50 px-4 py-3 text-base focus:border-transparent focus:outline-none focus:ring-2 focus:ring-green-600`}
            />
            {errors.first ? <p id="client-first-name-error" className="mt-2 text-sm font-medium text-red-700">{errors.first}</p> : null}
          </div>
          <div>
            <label htmlFor="client-last-name" className="mb-1.5 block text-sm font-semibold text-gray-700">Nom</label>
            <input
              id="client-last-name"
              value={lastName}
              onChange={e => { setLastName(e.target.value); setErrors(({ last: _, ...rest }) => rest); }}
              placeholder="Ex : Traoré"
              autoComplete="family-name"
              autoCapitalize="words"
              maxLength={60}
              aria-invalid={errors.last ? true : undefined}
              aria-describedby={errors.last ? 'client-last-name-error' : undefined}
              className={`w-full min-h-11 rounded-xl border ${errors.last ? 'border-red-600' : 'border-gray-200'} bg-gray-50 px-4 py-3 text-base focus:border-transparent focus:outline-none focus:ring-2 focus:ring-green-600`}
            />
            {errors.last ? <p id="client-last-name-error" className="mt-2 text-sm font-medium text-red-700">{errors.last}</p> : null}
          </div>
          {errors.form ? <p role="alert" className="text-sm font-medium text-red-700">{errors.form}</p> : null}
          <button
            type="submit"
            disabled={saving}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-green-600 to-emerald-700 py-3.5 text-sm font-bold text-white transition-[box-shadow,opacity,transform] duration-150 hover:shadow-lg hover:shadow-green-200 active:scale-95 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:ring-offset-2 motion-reduce:transform-none"
          >
            {saving ? <Loader2 size={18} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : null} Enregistrer
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 w-full rounded-xl text-sm font-semibold text-gray-600 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600"
          >
            Plus tard
          </button>
        </form>
      </div>
    </div>
  );
}
