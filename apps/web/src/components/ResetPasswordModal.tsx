import { useState } from 'react';
import { useAuth, errorMessage } from '@lumoo/core';
import { useToast } from '../context/ToastContext';

// Ouverte par le lien « mot de passe oublié » reçu par email (?reset_token=…&email=…).
export default function ResetPasswordModal() {
  const { resetPassword, clearPasswordRecovery, passwordRecovery, setShowAuth } = useAuth();
  const { showToast } = useToast();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password !== confirm) { setError('Les mots de passe ne correspondent pas'); return; }
    if (password.length < 8 || !/[A-Z]/.test(password) || !/\d/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
      setError('Au moins 8 caractères, 1 majuscule, 1 chiffre et 1 caractère spécial');
      return;
    }
    setLoading(true);
    try {
      await resetPassword(password);
      showToast('Mot de passe mis à jour. Vous pouvez vous connecter.');
      setShowAuth(true);
    } catch (err) {
      setError(errorMessage(err, 'Le lien est invalide ou a expiré. Demandez-en un nouveau.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="reset-title">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
      <div className="relative bg-white rounded-3xl shadow-2xl w-full max-w-md p-6 animate-slide-up">
        <h3 id="reset-title" className="text-lg font-extrabold text-gray-800 mb-1">🔒 Nouveau mot de passe</h3>
        <p className="text-sm text-gray-600 mb-4">
          Choisissez un nouveau mot de passe pour <span className="font-semibold">{passwordRecovery?.email}</span>.
        </p>
        {error && <div role="alert" className="mb-3 p-3 bg-red-50 border border-red-100 rounded-xl text-sm font-bold text-red-700">{error}</div>}
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="reset-password" className="mb-1 block text-sm font-semibold text-gray-800">Nouveau mot de passe</label>
            <input id="reset-password" type="password" value={password} onChange={e => setPassword(e.target.value)}
              autoComplete="new-password" minLength={8} required
              className="min-h-11 w-full px-4 py-3 bg-gray-50 border border-gray-300 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-green-600" />
          </div>
          <div>
            <label htmlFor="reset-confirm" className="mb-1 block text-sm font-semibold text-gray-800">Confirmer le mot de passe</label>
            <input id="reset-confirm" type="password" value={confirm} onChange={e => setConfirm(e.target.value)}
              autoComplete="new-password" minLength={8} required
              className="min-h-11 w-full px-4 py-3 bg-gray-50 border border-gray-300 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-green-600" />
          </div>
          <button type="submit" disabled={loading}
            className="min-h-11 w-full py-3.5 bg-gradient-to-r from-green-500 to-emerald-600 text-white font-bold rounded-xl text-sm transition-transform active:scale-95 disabled:opacity-50">
            {loading ? 'Enregistrement...' : 'Mettre à jour'}
          </button>
          <button type="button" onClick={clearPasswordRecovery}
            className="min-h-11 w-full rounded-xl text-sm font-semibold text-gray-700 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-green-600">
            Annuler
          </button>
        </form>
      </div>
    </div>
  );
}
