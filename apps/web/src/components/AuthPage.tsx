import { useCallback, useState } from 'react';
import { ArrowLeft, Loader2, MailCheck, UserCog } from 'lucide-react';
import { useAuth, apiRequestPasswordReset, needsClientName, usePhoneCode, isValidPhone } from '@lumoo/core';
import { PhoneCodeBox } from './PhoneVerificationBox';
import { useToast } from '../context/ToastContext';
import Logo from './Logo';
import PhoneInput from './PhoneInput';

function PasswordVisibilityButton({ visible, inputId, onToggle }: { visible: boolean; inputId: string; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
      aria-controls={inputId}
      aria-pressed={visible}
      className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-gray-500 transition-colors duration-200 hover:text-gray-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
        {visible ? (
          <>
            <path d="M3 3l18 18" />
            <path d="M10.6 10.6a2 2 0 002.8 2.8" />
            <path d="M9.9 5.2A10.8 10.8 0 0112 5c5 0 8.3 4.5 9 6-.3.7-1.1 1.8-2.3 2.9" />
            <path d="M6.2 6.2C4.4 7.4 3.3 9.2 3 11c.7 1.5 4 6 9 6 1 0 1.9-.2 2.8-.5" />
          </>
        ) : (
          <>
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z" />
            <circle cx="12" cy="12" r="3" />
          </>
        )}
      </svg>
    </button>
  );
}

const inputClass =
  'w-full min-h-11 px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-green-600 focus:border-transparent';
const primaryButtonClass =
  'w-full min-h-11 py-3.5 bg-gradient-to-r from-green-600 to-emerald-700 text-white font-bold rounded-xl hover:shadow-lg hover:shadow-green-200 transition-[box-shadow,opacity,transform] duration-150 active:scale-95 motion-reduce:transform-none text-sm disabled:opacity-50 flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:ring-offset-2';
const linkButtonClass =
  'inline-flex min-h-11 items-center gap-2 rounded-lg px-1 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600';

/**
 * Connexion à Lumoo.
 * - Clients : uniquement le numéro de téléphone et un code reçu sur WhatsApp. Un numéro nouveau
 *   crée le compte ; le nom est demandé juste après (ClientNameDialog).
 * - Livreurs : identifiant + mot de passe, derrière le lien « Espace livreur ».
 *   L'API refuse la connexion par code à ces comptes. Les administrateurs ont leur propre site (apps/admin).
 */
export default function AuthPage() {
  const { login, loginWithPhoneCode } = useAuth();
  const { showToast } = useToast();
  const [mode, setMode] = useState<'client' | 'team' | 'reset'>('client');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Client : connexion (ou création du compte) par code WhatsApp.
  const [codePhone, setCodePhone] = useState('');
  const submitCode = useCallback(async (phone: string, code: string) => {
    const u = await loginWithPhoneCode(phone, code);
    // Nouveau compte : pas encore de nom (il est demandé juste après).
    showToast(needsClientName(u) ? 'Bienvenue sur Lumoo !' : `Bienvenue ${u.name} !`);
    return true as const;
  }, [loginWithPhoneCode, showToast]);
  const phoneCode = usePhoneCode(codePhone, submitCode);

  // Équipe : identifiant + mot de passe.
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Mot de passe oublié (équipe).
  const [resetEmail, setResetEmail] = useState('');
  const [resetSent, setResetSent] = useState(false);

  const goTo = (next: 'client' | 'team' | 'reset', focusId?: string) => {
    setMode(next);
    setError('');
    setResetSent(false);
    if (focusId) requestAnimationFrame(() => document.getElementById(focusId)?.focus());
  };

  const handleTeamLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier || !password) return;
    setLoading(true);
    setError('');
    try {
      const user = await login(identifier, password);
      if (user) showToast(`Bienvenue ${user.name} !`);
      else setError('Identifiant ou mot de passe incorrect.');
    } catch (err: any) {
      setError(err.message || 'Erreur lors de la connexion');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = resetEmail.trim();
    if (!email) return;
    setLoading(true);
    setError('');
    try {
      await apiRequestPasswordReset(email);
      setResetSent(true);
    } catch (err: any) {
      setError(err?.message || 'Erreur lors de la demande');
    } finally {
      setLoading(false);
    }
  };

  const backButton = (label: string, target: 'client' | 'team', focusId: string) => (
    <button type="button" onClick={() => goTo(target, focusId)} className={`${linkButtonClass} text-gray-700 hover:text-green-700`}>
      <ArrowLeft size={18} aria-hidden="true" /> {label}
    </button>
  );

  return (
    <div className="bg-gradient-to-br from-green-50 via-white to-emerald-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className="flex justify-center mb-3">
            <Logo size={200} />
          </div>
          <p className="text-sm text-gray-600">Votre marché en ligne, livré chez vous.</p>
        </div>

        <div className="bg-white rounded-3xl shadow-xl shadow-green-100/50 border border-gray-100 overflow-hidden">
          {mode === 'client' && (
            <div className="p-6 space-y-4">
              <div>
                <h2 className="text-xl font-extrabold text-gray-900">Connexion</h2>
                <p className="mt-1 text-sm text-gray-600">
                  Entrez votre numéro : vous recevez un code sur WhatsApp. Nouveau client ? Votre compte est créé tout seul.
                </p>
              </div>
              <div>
                <label htmlFor="login-phone" className="block text-sm font-semibold text-gray-700 mb-1.5">Numéro de téléphone (WhatsApp)</label>
                <PhoneInput id="login-phone" value={codePhone} onChange={setCodePhone} required />
              </div>
              <PhoneCodeBox
                code={phoneCode}
                phoneReady={isValidPhone(codePhone)}
                inputId="login-code"
                title="Code de connexion"
                description="Un code à 6 chiffres, valable quelques minutes. Si vous avez déjà commandé avec ce numéro, vous retrouverez vos commandes."
                verifyLabel="Se connecter"
                verifiedText="Connecté"
              />
              <div className="border-t border-gray-100 pt-3 text-center">
                <button
                  type="button"
                  onClick={() => goTo('team', 'team-identifier')}
                  className={`${linkButtonClass} text-gray-600 hover:text-green-700`}
                >
                  <UserCog size={18} aria-hidden="true" /> Espace livreur
                </button>
              </div>
            </div>
          )}

          {mode === 'team' && (
            <form onSubmit={handleTeamLogin} className="p-6 space-y-4">
              <div>
                <h2 className="text-xl font-extrabold text-gray-900">Espace livreur</h2>
                <p className="mt-1 text-sm text-gray-600">Réservé aux livreurs de Lumoo.</p>
              </div>
              <div>
                <label htmlFor="team-identifier" className="block text-sm font-semibold text-gray-700 mb-1.5">E-mail ou numéro de téléphone</label>
                <input
                  id="team-identifier"
                  type="text"
                  value={identifier}
                  onChange={e => setIdentifier(e.target.value)}
                  placeholder="votre@email.com ou 70 11 22 33"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  className={inputClass}
                  required
                />
              </div>
              <div>
                <label htmlFor="team-password" className="block text-sm font-semibold text-gray-700 mb-1.5">Mot de passe</label>
                <div className="relative">
                  <input
                    id="team-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? 'team-error' : undefined}
                    className={`${inputClass} pr-12`}
                    required
                  />
                  <PasswordVisibilityButton visible={showPassword} inputId="team-password" onToggle={() => setShowPassword(v => !v)} />
                </div>
                {error ? <p id="team-error" role="alert" className="mt-2 text-sm font-medium text-red-700">{error}</p> : null}
              </div>

              <button type="submit" disabled={loading} className={primaryButtonClass}>
                {loading ? <><Loader2 size={18} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> Connexion…</> : 'Se connecter'}
              </button>

              {/* En 375 px, les deux liens passent l'un sous l'autre. */}
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                {backButton('Connexion client', 'client', 'login-phone')}
                <button
                  type="button"
                  onClick={() => goTo('reset', 'reset-email')}
                  className={`${linkButtonClass} text-gray-600 hover:text-green-700`}
                >
                  Mot de passe oublié ?
                </button>
              </div>
            </form>
          )}

          {mode === 'reset' && !resetSent && (
            <form onSubmit={handleResetPassword} className="p-6 space-y-4">
              <div>
                <h2 className="text-xl font-extrabold text-gray-900">Mot de passe oublié</h2>
                <p className="mt-1 text-sm text-gray-600">Entrez votre e-mail : nous vous enverrons un lien pour choisir un nouveau mot de passe.</p>
              </div>
              <div>
                <label htmlFor="reset-email" className="block text-sm font-semibold text-gray-700 mb-1.5">E-mail</label>
                <input
                  id="reset-email"
                  type="email"
                  value={resetEmail}
                  onChange={e => setResetEmail(e.target.value)}
                  placeholder="votre@email.com"
                  autoComplete="email"
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? 'reset-error' : undefined}
                  className={inputClass}
                  required
                />
                {error ? <p id="reset-error" role="alert" className="mt-2 text-sm font-medium text-red-700">{error}</p> : null}
              </div>
              <button type="submit" disabled={loading} className={primaryButtonClass}>
                {loading ? <><Loader2 size={18} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> Envoi…</> : 'Envoyer le lien'}
              </button>
              {backButton('Retour', 'team', 'team-identifier')}
            </form>
          )}

          {mode === 'reset' && resetSent && (
            <div className="p-6 space-y-4 text-center">
              <MailCheck size={40} className="mx-auto text-green-700" aria-hidden="true" />
              <h2 role="status" className="text-lg font-extrabold text-gray-900">Vérifiez votre boîte mail</h2>
              <p className="text-sm text-gray-600">
                Si un compte existe pour <span className="font-bold text-gray-800">{resetEmail}</span>, un e-mail vient d'être envoyé.
                Ouvrez-le et cliquez sur « Réinitialiser le mot de passe ». Pensez à regarder les spams ; le lien expire au bout d'une heure.
              </p>
              {backButton('Retour à la connexion', 'team', 'team-identifier')}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
