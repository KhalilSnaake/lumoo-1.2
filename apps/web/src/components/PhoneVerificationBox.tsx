import { useState } from 'react';
import { BadgeCheck, Loader2 } from 'lucide-react';
import type { usePhoneVerification } from '@lumoo/core';

type Verification = ReturnType<typeof usePhoneVerification>;

// Étape « vérifier mon numéro » : visible seulement si l'API l'exige (PHONE_VERIFICATION_REQUIRED).
// Le code à 6 chiffres arrive par WhatsApp.
export default function PhoneVerificationBox({ verification, phoneReady }: { verification: Verification; phoneReady: boolean }) {
  const { required, status, error, cooldown, sendCode, verify } = verification;
  const [code, setCode] = useState('');

  if (!required) return null;

  if (status === 'verified') {
    return (
      <div role="status" className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-semibold text-green-800">
        <BadgeCheck size={20} aria-hidden="true" /> Numéro vérifié
      </div>
    );
  }

  const sending = status === 'sending';
  const verifying = status === 'verifying';
  const codeSent = status === 'sent' || verifying;

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4">
      <p className="font-bold text-gray-900">Vérifiez votre numéro</p>
      <p className="mt-1 text-sm text-gray-600">Nous vous envoyons un code à 6 chiffres sur WhatsApp, au numéro saisi ci-dessus.</p>

      {codeSent ? (
        <div className="mt-3">
          <label htmlFor="phone-code" className="mb-1 block text-xs font-medium text-gray-600">Code reçu par WhatsApp</label>
          <input
            id="phone-code"
            value={code}
            onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="123456"
            className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-center text-xl font-bold tracking-widest outline-none focus:ring-2 focus:ring-green-500"
          />
          <button
            type="button"
            onClick={() => verify(code)}
            disabled={code.length !== 6 || verifying}
            className="mt-3 flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-green-600 px-4 py-3 font-bold text-white transition-opacity disabled:opacity-40"
          >
            {verifying ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : null} Vérifier le code
          </button>
          <button
            type="button"
            onClick={() => { setCode(''); void sendCode(); }}
            disabled={cooldown > 0 || sending}
            className="mt-2 min-h-11 w-full cursor-pointer text-sm font-semibold text-green-700 disabled:cursor-default disabled:text-gray-500"
          >
            {cooldown > 0 ? `Renvoyer le code (${cooldown} s)` : 'Renvoyer le code'}
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => void sendCode()}
          disabled={!phoneReady || sending}
          className="mt-3 flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-green-600 px-4 py-3 font-bold text-white transition-opacity disabled:opacity-40"
        >
          {sending ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : null} Recevoir le code par WhatsApp
        </button>
      )}

      {error ? <p role="alert" className="mt-2 text-sm text-red-600">{error}</p> : null}
    </div>
  );
}
