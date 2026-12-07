import { useEffect, useRef, useState } from 'react';
import { BadgeCheck, Loader2, MessageCircle, ShieldCheck } from 'lucide-react';
import type { PhoneVerificationStatus, usePhoneVerification } from '@lumoo/core';

/** Ce dont la boîte a besoin : fourni par `usePhoneCode` ou `usePhoneVerification` (@lumoo/core). */
export interface PhoneCodeState {
  status: PhoneVerificationStatus;
  error: string | null;
  cooldown: number;
  sendCode: () => Promise<void>;
  verify: (code: string) => Promise<void>;
}

interface PhoneCodeBoxProps {
  code: PhoneCodeState;
  /** Le numéro saisi est complet (nombre de chiffres de son pays). */
  phoneReady: boolean;
  title?: string;
  description?: string;
  verifyLabel?: string;
  verifiedText?: string;
  /** Identifiant unique du champ du code (plusieurs boîtes peuvent coexister). */
  inputId?: string;
}

/**
 * Envoi d'un code à 6 chiffres sur WhatsApp puis saisie du code. Bouton d'envoi au vert WhatsApp
 * (#25D366, texte foncé pour le contraste) ; le collage et le remplissage automatique sont permis.
 */
export function PhoneCodeBox({
  code: state,
  phoneReady,
  title = 'Vérifiez votre numéro',
  description = 'Nous vous envoyons un code à 6 chiffres sur WhatsApp, au numéro saisi ci-dessus.',
  verifyLabel = 'Vérifier le code',
  verifiedText = 'Numéro vérifié',
  inputId = 'phone-code',
}: PhoneCodeBoxProps) {
  const { status, error, cooldown, sendCode, verify } = state;
  const [code, setCode] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const sending = status === 'sending';
  const verifying = status === 'verifying';
  const codeSent = status === 'sent' || verifying;

  // Le code vient d'être envoyé : on place le curseur dans le champ.
  useEffect(() => {
    if (status === 'sent') inputRef.current?.focus();
  }, [status]);

  const errorId = `${inputId}-error`;

  // Zone d'annonce toujours présente, à la même place : un lecteur d'écran n'annonce pas une zone
  // `role="status"` qui apparaît en même temps que son texte.
  return (
    <>
      <p role="status" className="sr-only">{status === 'verified' ? verifiedText : ''}</p>
      {status === 'verified' ? (
        <div className="flex items-center gap-2 rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-semibold text-green-800">
          <BadgeCheck size={20} className="shrink-0" aria-hidden="true" /> {verifiedText}
        </div>
      ) : (
        renderCodeForm()
      )}
    </>
  );

  // Appelée comme une fonction (pas un composant) : le champ du code garde le focus à chaque frappe.
  function renderCodeForm() {
    return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4">
      <p className="flex items-center gap-2 font-bold text-gray-900">
        <ShieldCheck size={20} className="text-green-700" aria-hidden="true" /> {title}
      </p>
      <p className="mt-1 text-sm text-gray-600">{description}</p>

      {codeSent ? (
        <form
          className="mt-3"
          onSubmit={(e) => { e.preventDefault(); if (code.length === 6) void verify(code); }}
        >
          <label htmlFor={inputId} className="mb-1 block text-sm font-semibold text-gray-700">Code reçu sur WhatsApp</label>
          <input
            ref={inputRef}
            id={inputId}
            value={code}
            onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="123456"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            className="w-full min-h-11 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-center text-xl font-bold tracking-widest text-gray-900 outline-none focus:bg-white focus:ring-2 focus:ring-green-600"
          />
          {error ? <p id={errorId} role="alert" className="mt-2 text-sm font-medium text-red-700">{error}</p> : null}
          <button
            type="submit"
            disabled={code.length !== 6 || verifying}
            className="mt-3 flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-green-700 px-4 py-3 font-bold text-white transition-[opacity,transform] duration-150 active:scale-95 disabled:cursor-default disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:ring-offset-2 motion-reduce:transform-none"
          >
            {verifying ? <Loader2 size={18} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : null} {verifyLabel}
          </button>
          <button
            type="button"
            onClick={() => { setCode(''); void sendCode(); }}
            disabled={cooldown > 0 || sending}
            className="mt-2 min-h-11 w-full cursor-pointer rounded-xl text-sm font-semibold text-green-800 disabled:cursor-default disabled:text-gray-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600"
          >
            {cooldown > 0 ? `Renvoyer le code (${cooldown} s)` : 'Renvoyer le code'}
          </button>
        </form>
      ) : (
        <>
          <button
            type="button"
            onClick={() => void sendCode()}
            disabled={!phoneReady || sending}
            className="mt-3 flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 font-bold text-gray-900 transition-[opacity,transform] duration-150 active:scale-95 disabled:cursor-default disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-700 focus-visible:ring-offset-2 motion-reduce:transform-none"
          >
            {sending
              ? <Loader2 size={18} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
              : <MessageCircle size={18} aria-hidden="true" />}
            Recevoir le code sur WhatsApp
          </button>
          {error ? <p role="alert" className="mt-2 text-sm font-medium text-red-700">{error}</p> : null}
        </>
      )}
    </div>
    );
  }
}

type Verification = ReturnType<typeof usePhoneVerification>;

/**
 * Étape « vérifier mon numéro » du passage de commande. Toujours affichée sans compte (commander
 * exige une connexion) : le code connecte le client (compte lié à son numéro). Connecté : seulement
 * si l'API l'exige. Après le bon code, la boîte reste affichée : « Numéro vérifié — vous êtes connecté ».
 */
export default function PhoneVerificationBox({ verification, phoneReady, inputId }: { verification: Verification; phoneReady: boolean; inputId?: string }) {
  if (!verification.required) return null;

  return (
    <PhoneCodeBox
      code={verification}
      phoneReady={phoneReady}
      inputId={inputId}
      title="Vérifiez votre numéro"
      description={verification.willSignIn
        ? 'Obligatoire pour commander : nous vous envoyons un code à 6 chiffres sur WhatsApp. Votre numéro devient votre compte Lumoo, pour suivre vos commandes.'
        : 'Nous vous envoyons un code à 6 chiffres sur WhatsApp, au numéro saisi ci-dessus.'}
      verifyLabel={verification.willSignIn ? 'Vérifier et continuer' : 'Vérifier le code'}
      verifiedText={verification.signedIn ? 'Numéro vérifié — vous êtes connecté' : 'Numéro vérifié'}
    />
  );
}
