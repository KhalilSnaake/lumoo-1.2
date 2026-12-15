// Formulaires de la console : fenêtre en étapes (sans défilement), champs, fichiers, cases à cocher.
// Un champ obligatoire porte une étoile rouge ; son erreur s'affiche juste dessous, en français.
import {
  createContext, useContext, useEffect, useRef, useState,
  type ComponentProps, type FormEvent, type ReactNode,
} from 'react';
import { createPortal, flushSync } from 'react-dom';
import { ArrowLeft, ArrowRight, Check, CircleAlert, Eye, EyeOff, FileCheck2, ImagePlus, Loader2, Upload, X } from 'lucide-react';
import { useModalDialog } from '../../hooks/useModalDialog';
import { cn } from '../../utils/cn';
import PhoneInput from '../PhoneInput';
import { useConfirm, useConfirmOpen } from './console';
import { Button } from './ui';

// ──── Champ : étiquette, étoile, aide, erreur ────
type FieldState = { id: string; required: boolean; invalid: boolean; describedBy?: string };
const FieldContext = createContext<FieldState>({ id: '', required: false, invalid: false });

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function messageFor(el: Control): string {
  const v = el.validity;
  if (v.valueMissing) {
    if (el.type === 'file') return 'Ajoutez ce fichier.';
    if (el.type === 'checkbox') return 'Cochez cette case pour continuer.';
    return el instanceof HTMLSelectElement ? 'Faites un choix dans la liste.' : 'Ce champ est obligatoire.';
  }
  if (v.customError) return el.validationMessage;
  if (v.tooShort) return `${(el as HTMLInputElement).minLength} caractères minimum.`;
  if (v.patternMismatch || (v.typeMismatch && el.type === 'url')) return "L'adresse doit commencer par https://";
  if (v.typeMismatch) return 'Adresse e-mail incomplète (exemple : nom@exemple.com).';
  if (v.rangeUnderflow) return `La valeur minimale est ${(el as HTMLInputElement).min}.`;
  if (v.rangeOverflow) return `La valeur maximale est ${(el as HTMLInputElement).max}.`;
  if (v.stepMismatch) return 'Entrez un nombre entier.';
  return 'Valeur incorrecte.';
}

/** Garde le message d'erreur du champ : posé à la validation, effacé dès la saisie. */
function useFieldError() {
  const [error, setError] = useState('');
  return {
    error,
    setError,
    handlers: {
      onInvalidCapture: (e: FormEvent<HTMLElement>) => { e.preventDefault(); setError(messageFor(e.target as Control)); },
      // Pas en phase de capture : React y redessinerait le champ avant d'avoir lu la lettre tapée.
      onInput: () => setError(''),
    },
  };
}

export function RequiredMark() {
  return <span aria-hidden="true" className="ml-0.5 font-bold text-red-600">*</span>;
}

function ErrorText({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} className="mt-1.5 flex items-start gap-1.5 text-[0.8125rem] font-semibold text-error">
      <CircleAlert aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />{children}
    </p>
  );
}

export function Field({ id, label, required = false, hint, className, children }: {
  id: string;
  label: string;
  required?: boolean;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const { error, handlers } = useFieldError();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={cn('min-w-0', className)} {...handlers}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-bold text-ink">{label}{required && <RequiredMark />}</label>
      <FieldContext.Provider value={{ id, required, invalid: !!error, describedBy }}>{children}</FieldContext.Provider>
      {error ? <ErrorText id={`${id}-error`}>{error}</ErrorText> : hint && <p id={`${id}-hint`} className="mt-1.5 text-[0.8125rem] leading-snug text-ink-soft">{hint}</p>}
    </div>
  );
}

const controlClass = (invalid: boolean) => cn(
  'block min-h-12 w-full rounded-xl border bg-white px-3.5 text-base text-ink outline-none transition-colors duration-150 placeholder:text-ink-soft focus:ring-3',
  invalid ? 'border-error focus:ring-error/15' : 'border-[#87938a] hover:border-ink-soft focus:border-primary focus:ring-primary/15',
);

/** Attributs communs d'un champ, lus dans le contexte de `Field`. */
function useControl() {
  const { id, required, invalid, describedBy } = useContext(FieldContext);
  return { invalid, attrs: { id, required, 'aria-invalid': invalid || undefined, 'aria-describedby': describedBy } };
}

type InputProps = Omit<ComponentProps<'input'>, 'id' | 'required' | 'onChange'> & {
  onChange?: (value: string) => void;
  /** Règle propre au formulaire : message affiché si elle n'est pas respectée. */
  check?: string | false;
  /** Unité affichée à droite (FCFA…). */
  suffix?: string;
};

export function Input({ onChange, check, suffix, className, ...props }: InputProps) {
  const { invalid, attrs } = useControl();
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.setCustomValidity(check || ''), [check]);
  return (
    <div className="relative">
      {/* Ces formulaires décrivent quelqu'un d'autre : le navigateur ne doit pas y mettre l'administrateur. */}
      <input ref={ref} autoComplete="off" {...props} {...attrs} onChange={(e) => onChange?.(e.target.value)} className={cn(controlClass(invalid), suffix && 'pr-16', props.readOnly && 'bg-slate-50 text-ink-soft', className)} />
      {suffix && <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-sm font-bold text-ink-soft">{suffix}</span>}
    </div>
  );
}

export function PasswordInput({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder?: string }) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  // Même règle que l'API (AuthController::passwordRule).
  const weak = value !== '' && !(/\p{L}/u.test(value) && /\d/.test(value));
  return (
    <div className="relative">
      <Input
        type={visible ? 'text' : 'password'} value={value} onChange={onChange} placeholder={placeholder}
        autoComplete="new-password" minLength={8} maxLength={128} className="pr-13"
        check={value.length > 0 && value.length < 8 ? '8 caractères minimum.' : weak && 'Ajoutez au moins une lettre et un chiffre.'}
      />
      <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} className="absolute right-0.5 top-0.5 flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg text-ink-soft hover:text-ink">
        <Icon aria-hidden="true" className="h-5 w-5" />
      </button>
    </div>
  );
}

export function Textarea({ onChange, className, ...props }: Omit<ComponentProps<'textarea'>, 'id' | 'required' | 'onChange'> & { onChange: (value: string) => void }) {
  const { invalid, attrs } = useControl();
  return <textarea rows={2} autoComplete="off" {...props} {...attrs} onChange={(e) => onChange(e.target.value)} className={cn(controlClass(invalid), 'resize-none py-3 leading-6', className)} />;
}

export function Select({ onChange, className, ...props }: Omit<ComponentProps<'select'>, 'id' | 'required' | 'onChange'> & { onChange: (value: string) => void }) {
  const { invalid, attrs } = useControl();
  return <select {...props} {...attrs} onChange={(e) => onChange(e.target.value)} className={cn(controlClass(invalid), 'cursor-pointer', className)} />;
}

export function PhoneField({ value, onChange, international = false }: { value: string; onChange: (value: string) => void; international?: boolean }) {
  const { id, required, invalid, describedBy } = useContext(FieldContext);
  return <PhoneInput id={id} required={required} invalid={invalid} describedBy={describedBy} value={value} onChange={onChange} international={international} />;
}

/** Case à cocher dans un encadré cliquable (consentement, options). */
export function CheckField({ id, label, hint, checked, onChange, required = false, className }: {
  id: string;
  label: ReactNode;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  required?: boolean;
  className?: string;
}) {
  const { error, handlers } = useFieldError();
  return (
    <div className={className} {...handlers}>
      <label htmlFor={id} className={cn(
        'flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 text-sm transition-colors duration-150',
        error ? 'border-error' : checked ? 'border-primary bg-primary-soft' : 'border-[#87938a] hover:bg-slate-50',
      )}>
        <input id={id} type="checkbox" checked={checked} required={required} onChange={(e) => onChange(e.target.checked)} aria-invalid={!!error || undefined} aria-describedby={error ? `${id}-error` : undefined} className="h-5 w-5 shrink-0 cursor-pointer accent-primary" />
        <span className="min-w-0">
          <span className="font-semibold text-ink">{label}{required && <RequiredMark />}</span>
          {hint && <span className="mt-0.5 block text-[0.8125rem] text-ink-soft">{hint}</span>}
        </span>
      </label>
      {error && <ErrorText id={`${id}-error`}>{error}</ErrorText>}
    </div>
  );
}

const fileSize = (bytes: number) => bytes < 1024 * 1024
  ? `${Math.max(1, Math.round(bytes / 1024))} Ko`
  : `${(bytes / 1024 / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`;

const IMAGES = 'image/jpeg,image/png,.jpg,.jpeg,.png';
const DOCUMENTS = 'image/jpeg,image/png,application/pdf,.jpg,.jpeg,.png,.pdf';

/**
 * Zone d'envoi : clic, clavier ou glisser-déposer (le champ natif, transparent, couvre la zone).
 * `file` : fichier gardé jusqu'à l'envoi du formulaire. `current` : adresse du fichier déjà enregistré.
 */
export function FileField({ id, label, required = false, kind, maxMb, file, current, currentIsPdf, onFile, uploading = false, large = false, formats, className }: {
  id: string;
  label: string;
  required?: boolean;
  kind: 'image' | 'document';
  maxMb: number;
  file?: File | null;
  /** `true` : un fichier existe, sans aperçu disponible. */
  current?: string | boolean;
  currentIsPdf?: boolean;
  onFile: (file: File | null) => void;
  uploading?: boolean;
  /** Grand aperçu (image de produit, bannière). */
  large?: boolean;
  formats?: string;
  className?: string;
}) {
  const { error, setError, handlers } = useFieldError();
  const [preview, setPreview] = useState('');
  useEffect(() => {
    if (!file?.type.startsWith('image/')) { setPreview(''); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const currentUrl = typeof current === 'string' ? current : '';
  const image = preview || (!file && !currentIsPdf ? currentUrl : '');
  const filled = !!file || !!current;
  const Icon = uploading ? Loader2 : filled ? FileCheck2 : kind === 'image' ? ImagePlus : Upload;
  const title = uploading ? 'Envoi en cours…' : file ? file.name : filled ? (kind === 'image' ? "Changer l'image" : 'Remplacer le document') : kind === 'image' ? 'Ajouter une image' : 'Ajouter un document';
  const detail = file ? fileSize(file.size) : `${formats ?? (kind === 'image' ? 'JPEG ou PNG' : 'PDF, JPEG ou PNG')}, ${maxMb} Mo maximum`;

  const pick = (input: HTMLInputElement) => {
    const picked = input.files?.[0];
    input.value = ''; // permet de rechoisir le même fichier
    if (!picked) return;
    if (picked.size > maxMb * 1024 * 1024) { setError(`Ce fichier dépasse ${maxMb} Mo. Choisissez-en un plus léger.`); return; }
    onFile(picked);
  };

  return (
    <div className={cn('min-w-0', large && 'flex flex-col', className)} {...handlers}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-bold text-ink">{label}{required && <RequiredMark />}</label>
      <div className={cn(
        'relative flex rounded-xl border border-dashed transition-colors duration-150 focus-within:border-primary focus-within:ring-3 focus-within:ring-primary/15',
        large ? 'min-h-28 flex-1 flex-col items-center justify-center gap-1 p-2 text-center sm:min-h-36 sm:gap-2 sm:p-3' : 'min-h-[68px] items-center gap-3 px-3 py-2',
        error ? 'border-error' : filled ? 'border-primary bg-primary-soft/60' : 'border-[#87938a] hover:border-primary hover:bg-primary-soft/60',
      )}>
        <input
          id={id} type="file" accept={kind === 'image' ? IMAGES + (formats?.includes('WebP') ? ',image/webp,.webp' : '') : DOCUMENTS}
          required={required && !filled} disabled={uploading}
          aria-invalid={!!error || undefined} aria-describedby={error ? `${id}-error` : `${id}-detail`}
          onChange={(e) => pick(e.target)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0 file:cursor-pointer disabled:cursor-wait"
        />
        {image && !uploading
          ? <img src={image} alt="" className={large ? 'h-14 max-w-full rounded-lg object-contain sm:h-32' : 'h-[52px] w-[52px] shrink-0 rounded-lg border border-line bg-white object-cover'} />
          : <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary"><Icon aria-hidden="true" className={cn('h-5 w-5', uploading && 'animate-spin')} /></span>}
        <span className={cn('min-w-0', large ? 'max-w-full' : 'flex-1')}>
          <span className="block truncate text-sm font-bold text-primary">{title}</span>
          <span id={`${id}-detail`} className="block text-[0.8125rem] text-ink-soft">{detail}</span>
        </span>
        {file ? (
          <button type="button" onClick={() => onFile(null)} aria-label={`Retirer ${file.name}`} className="relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-ink-soft hover:bg-white hover:text-error">
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        ) : kind === 'document' && currentUrl && (
          <a href={currentUrl} target="_blank" rel="noopener noreferrer" aria-label={`Voir : ${label}`} className="relative flex min-h-11 shrink-0 items-center rounded-lg px-2 text-sm font-bold text-primary underline underline-offset-2 hover:bg-white">Voir</a>
        )}
      </div>
      {error && <ErrorText id={`${id}-error`}>{error}</ErrorText>}
    </div>
  );
}

// ──── Fenêtre de formulaire ────
export interface FormStep { title: string; content: ReactNode }

/**
 * Formulaire dans une fenêtre. Plusieurs étapes : une seule visible à la fois, pour ne jamais défiler.
 * Toutes restent montées (même hauteur de fenêtre d'une étape à l'autre, saisie et erreurs gardées).
 * `editing` : fiche existante, on passe librement d'une étape à l'autre et on enregistre de partout.
 */
export function FormModal({ title, steps, editing = false, submitLabel, busyLabel = 'Enregistrement…', busy = false, blocked = false, notice, onSubmit, onClose }: {
  title: string;
  steps: FormStep[];
  editing?: boolean;
  submitLabel: string;
  busyLabel?: string;
  busy?: boolean;
  /** Enregistrement impossible pour l'instant (chargement, erreur expliquée dans `notice`). */
  blocked?: boolean;
  notice?: string;
  onSubmit: () => void | Promise<void>;
  onClose: () => void;
}) {
  const confirm = useConfirm();
  const [step, setStep] = useState(0);
  const dirty = useRef(false);
  const lastMove = useRef(0);
  const panels = useRef<(HTMLDivElement | null)[]>([]);
  const last = steps.length - 1;

  const close = async () => {
    if (busy) return;
    if (dirty.current && !(await confirm({ title: 'Abandonner la saisie ?', message: 'Les informations saisies dans ce formulaire seront perdues.', confirmLabel: 'Abandonner', danger: true }))) return;
    onClose();
  };
  const dialog = useModalDialog<HTMLDivElement>(!useConfirmOpen(), () => void close());

  const controls = (index: number) => Array.from(panels.current[index]?.querySelectorAll<Control>('input, select, textarea') ?? []);
  const show = (index: number, target?: Control) => {
    flushSync(() => setStep(index));
    (target ?? controls(index)[0])?.focus();
  };
  /** Affiche les erreurs de l'étape ; renvoie le premier champ à corriger. */
  const firstInvalid = (index: number) => controls(index).filter((el) => !el.checkValidity())[0];

  const submit = (e: FormEvent) => {
    e.preventDefault();
    // Un double clic sur « Continuer » ne doit pas valider l'étape suivante.
    if (busy || blocked || Date.now() - lastMove.current < 400) return;
    const final = editing || step === last;
    for (let i = final ? 0 : step; i <= (final ? last : step); i++) {
      const invalid = firstInvalid(i);
      if (invalid) { show(i, invalid); return; }
    }
    if (final) void onSubmit();
    else { lastMove.current = Date.now(); show(step + 1); }
  };

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center sm:p-4">
      <div className="absolute inset-0 animate-fade-in bg-ink/50" />
      <div ref={dialog} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className="relative h-dvh w-full max-w-3xl animate-slide-up overflow-hidden bg-white shadow-2xl sm:h-auto sm:rounded-3xl">
        <form noValidate onSubmit={submit} onInput={() => { dirty.current = true; }} className="flex h-full max-h-dvh flex-col sm:max-h-[calc(100dvh-2rem)]">
          <header className="flex items-center justify-between gap-3 px-4 pt-2 sm:px-7 sm:pt-5">
            <div className="min-w-0">
              <h2 className="truncate text-lg font-extrabold text-ink sm:text-xl">{title}</h2>
              <p className="text-[0.8125rem] text-ink-soft"><span className="font-bold text-red-600">*</span> Champ obligatoire</p>
            </div>
            <button type="button" onClick={() => void close()} aria-label="Fermer" className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-slate-100 hover:text-ink">
              <X aria-hidden="true" className="h-5 w-5" />
            </button>
          </header>

          {last > 0 && (
            <ol aria-label="Étapes" className="flex gap-2 px-4 pt-2 sm:gap-3 sm:px-7 sm:pt-4">
              {steps.map((s, i) => {
                const done = !editing && i < step;
                return (
                  <li key={s.title} className="min-w-0 flex-1">
                    <button
                      type="button"
                      // En création, on peut revenir en arrière ; avancer passe par « Continuer ».
                      disabled={busy || (!editing && i > step)}
                      aria-current={i === step ? 'step' : undefined}
                      onClick={() => show(i)}
                      className={cn('flex min-h-11 w-full cursor-pointer flex-col gap-1.5 text-left disabled:cursor-default', i === step ? 'text-ink' : 'text-ink-soft')}
                    >
                      <span aria-hidden="true" className={cn('h-1 w-full rounded-full transition-colors duration-200', done || i === step ? 'bg-primary' : 'bg-line')} />
                      <span className="flex w-full items-center gap-1 text-xs font-bold sm:text-sm">
                        {done && <Check aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-primary" />}
                        <span className="truncate">{s.title}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          )}

          {/* Le défilement ne sert que de secours (clavier du téléphone ouvert, texte agrandi). */}
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 sm:px-7 sm:py-5">
            {notice && <p role="alert" className="mb-4 rounded-xl bg-red-50 px-3.5 py-3 text-sm font-semibold text-error">{notice}</p>}
            <div className="grid">
              {steps.map((s, i) => (
                <div key={s.title} ref={(el) => { panels.current[i] = el; }} role={last > 0 ? 'group' : undefined} aria-label={last > 0 ? `Étape ${i + 1} sur ${steps.length} : ${s.title}` : undefined} className={cn('min-w-0 [grid-area:1/1]', i !== step && 'invisible')}>
                  {s.content}
                </div>
              ))}
            </div>
          </div>

          <footer className="flex items-center justify-between gap-2 border-t border-line px-4 py-2 sm:px-7 sm:py-4">
            {step > 0
              ? <Button icon={ArrowLeft} disabled={busy} onClick={() => show(step - 1)}>Retour</Button>
              : <Button disabled={busy} onClick={() => void close()}>Annuler</Button>}
            <div className="flex gap-2">
              {editing && step < last && <Button disabled={busy} onClick={() => show(step + 1)} className="hidden sm:inline-flex">Suivant</Button>}
              <button type="submit" disabled={busy || blocked} className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white transition-colors duration-150 hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50">
                {busy && <Loader2 aria-hidden="true" className="h-[18px] w-[18px] animate-spin" />}
                {busy ? busyLabel : editing || step === last ? submitLabel : 'Continuer'}
                {!busy && !editing && step < last && <ArrowRight aria-hidden="true" className="h-[18px] w-[18px]" />}
              </button>
            </div>
          </footer>
        </form>
      </div>
    </div>,
    document.body,
  );
}
