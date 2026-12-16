// Connexion à la console : identifiant + mot de passe, mot de passe oublié, nouveau mot de passe.
import { useEffect, useRef, useState, type FormEvent, type InputHTMLAttributes } from 'react';
import { ArrowLeft, Eye, EyeOff, Loader2, MailCheck } from 'lucide-react';
import { apiRequestPasswordReset, errorMessage, useAuth } from '@lumoo/core';
import { useToast } from '../context/ToastContext';
import { SHOP_URL } from '../utils/shop';
import Logo from './Logo';

const inputClass =
  'min-h-12 w-full rounded-xl border border-[#87938a] bg-white px-4 text-base text-ink outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/15';
const submitClass =
  'flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-4 font-extrabold text-white transition-colors hover:bg-primary-hover disabled:cursor-wait disabled:opacity-60';
const linkClass = 'inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-bold text-primary hover:underline';

function Field({ label, id, ...props }: { label: string; id: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-bold">{label}</label>
      <input id={id} required className={inputClass} {...props} />
    </div>
  );
}

function PasswordField({ label, id, ...props }: { label: string; id: string } & InputHTMLAttributes<HTMLInputElement>) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-bold">{label}</label>
      <div className="relative">
        <input id={id} type={visible ? 'text' : 'password'} required className={`${inputClass} pr-12`} {...props} />
        <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} aria-controls={id} className="absolute right-0.5 top-0.5 flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg text-ink-soft hover:text-ink">
          <Icon aria-hidden="true" className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}

type Mode = 'login' | 'forgot' | 'sent';

export default function LoginPage() {
  const { authLoading, login, passwordRecovery, resetPassword, clearPasswordRecovery } = useAuth();
  const { showToast } = useToast();
  const [mode, setMode] = useState<Mode>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const titleRef = useRef<HTMLHeadingElement>(null);

  const view = passwordRecovery ? 'reset' : mode;
  const firstView = useRef(view);
  useEffect(() => {
    document.title = 'Console Lumoo';
    if (firstView.current !== view) titleRef.current?.focus();
    firstView.current = view;
    setError('');
    setPassword('');
    setConfirm('');
  }, [view]);

  const submit = (action: () => Promise<void>) => async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(errorMessage(err, "L'opération n'a pas abouti. Réessayez."));
    } finally {
      setBusy(false);
    }
  };

  const onLogin = submit(async () => {
    const user = await login(identifier.trim(), password);
    if (!user) setError('Identifiant ou mot de passe incorrect.');
  });
  const onForgot = submit(async () => {
    await apiRequestPasswordReset(identifier.trim());
    setMode('sent');
  });
  const onReset = submit(async () => {
    if (password !== confirm) { setError('Les mots de passe ne correspondent pas.'); return; }
    if (password.length < 8 || !/[A-Z]/.test(password) || !/\d/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
      setError('Au moins 8 caractères, 1 majuscule, 1 chiffre et 1 caractère spécial.');
      return;
    }
    await resetPassword(password);
    setMode('login');
    showToast('Mot de passe mis à jour. Vous pouvez vous connecter.');
  });

  const titles = { login: 'Connexion à la console', forgot: 'Mot de passe oublié', sent: 'Vérifiez votre boîte mail', reset: 'Nouveau mot de passe' };
  const submitLabel = (label: string) => <>{busy && <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" />}{label}</>;
  const alert = error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-error">{error}</p>;
  const back = <button type="button" onClick={() => setMode('login')} className={linkClass}><ArrowLeft aria-hidden="true" className="h-[18px] w-[18px]" /> Retour à la connexion</button>;

  return (
    <main className="grid min-h-dvh bg-white text-ink lg:grid-cols-[7fr_minmax(440px,5fr)]">
      <div className="flex min-h-dvh flex-col px-6 py-6 sm:px-12 sm:py-8">
      <Logo size={200} height={70} priority className="self-center mt-12 sm:mt-20" />
      <div className="m-auto w-full max-w-[400px] py-10">
        <h1 ref={titleRef} tabIndex={-1} className="text-center text-[1.75rem] font-extrabold leading-tight tracking-tight outline-none sm:text-[2rem]">{titles[view]}</h1>

        {authLoading ? (
          <p role="status" className="mt-3 text-ink-soft">Vérification de votre session…</p>
        ) : view === 'login' ? (
          <form onSubmit={onLogin} className="mt-2 space-y-5">
            <p className="pb-2 text-center text-ink-soft">Gérez les commandes, les livraisons et le catalogue de Lumoo.</p>
            <Field label="E-mail ou numéro de téléphone" id="login-id" value={identifier} onChange={(e) => setIdentifier(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} />
            <PasswordField label="Mot de passe" id="login-password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
            {alert}
            <button type="submit" disabled={busy} className={submitClass}>{submitLabel('Se connecter')}</button>
            <div><button type="button" onClick={() => setMode('forgot')} className={linkClass}>Mot de passe oublié ?</button></div>
          </form>
        ) : view === 'forgot' ? (
          <form onSubmit={onForgot} className="mt-2 space-y-5">
            <p className="pb-2 text-ink-soft">Vous recevrez un lien pour choisir un nouveau mot de passe.</p>
            <Field label="E-mail" id="forgot-email" type="email" value={identifier} onChange={(e) => setIdentifier(e.target.value)} autoComplete="email" />
            {alert}
            <button type="submit" disabled={busy} className={submitClass}>{submitLabel('Envoyer le lien')}</button>
            <div>{back}</div>
          </form>
        ) : view === 'sent' ? (
          <div className="mt-5">
            <MailCheck aria-hidden="true" className="h-10 w-10 text-primary" />
            <p className="mt-3 leading-relaxed text-ink-soft">Si un compte existe pour <strong className="text-ink">{identifier}</strong>, un e-mail vient de partir. Le lien expire au bout d'une heure ; pensez à regarder les spams.</p>
            <div className="mt-4">{back}</div>
          </div>
        ) : (
          <form onSubmit={onReset} className="mt-2 space-y-5">
            <p className="pb-2 text-ink-soft">Pour le compte <strong className="text-ink">{passwordRecovery?.email}</strong></p>
            <PasswordField label="Nouveau mot de passe" id="reset-password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={8} />
            <PasswordField label="Confirmer le mot de passe" id="reset-confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" minLength={8} />
            {alert}
            <button type="submit" disabled={busy} className={submitClass}>{submitLabel('Enregistrer')}</button>
            <div><button type="button" onClick={clearPasswordRecovery} className={linkClass}>Annuler</button></div>
          </form>
        )}
      </div>
      <a href={SHOP_URL} className="inline-flex min-h-11 items-center self-start text-sm font-semibold text-ink-soft underline underline-offset-4 hover:text-ink">Aller à la boutique</a>
      </div>

      {/* Décor, seulement sur grand écran : lazy + parent masqué = jamais téléchargé sur téléphone. */}
      <div aria-hidden="true" className="sticky top-0 hidden h-dvh p-4 pr-0 lg:order-first lg:block">
        <img src="/images/connexion.webp" alt="" loading="lazy" className="h-full w-full rounded-[24px] bg-[#f7eedb] object-cover object-[75%_50%]" />
      </div>
    </main>
  );
}
