import { useCallback, useState } from 'react';
import { BadgeCheck, RefreshCw } from 'lucide-react';
import { useAuth, usePhoneCode, formatMaliPhone } from '@lumoo/core';
import { useToast } from '../context/ToastContext';
import MaliPhoneInput from './MaliPhoneInput';
import { PhoneCodeBox } from './PhoneVerificationBox';

/**
 * Profil : vérifier son numéro (ou en changer) par code WhatsApp. Un numéro vérifié permet de se
 * connecter par code ou par numéro + mot de passe ; les commandes passées sans compte avec ce numéro
 * sont rattachées au compte.
 */
export default function OwnPhoneVerification() {
  const { user, verifyOwnPhone } = useAuth();
  const { showToast } = useToast();
  const [changing, setChanging] = useState(false);
  const [phone, setPhone] = useState(user?.phoneVerified ? '' : (user?.phone ?? ''));

  const submit = useCallback(async (normalized: string, code: string) => {
    await verifyOwnPhone(normalized, code);
    showToast('Numéro vérifié. Vos commandes passées avec ce numéro sont dans votre compte.');
    setChanging(false);
    setPhone('');
    return true as const;
  }, [verifyOwnPhone, showToast]);
  const phoneCode = usePhoneCode(phone, submit);

  if (!user) return null;

  if (user.phoneVerified && !changing) {
    return (
      <section aria-labelledby="own-phone-title" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-green-100 bg-green-50/60 p-4">
        <div>
          <h3 id="own-phone-title" className="flex items-center gap-2 text-base font-bold text-gray-900">
            <BadgeCheck size={20} className="text-green-700" aria-hidden="true" /> Numéro vérifié
          </h3>
          <p className="mt-1 text-sm text-gray-700">Connectez-vous avec {formatMaliPhone(user.phone)} et un code WhatsApp.</p>
        </div>
        <button
          type="button"
          onClick={() => setChanging(true)}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-bold text-green-800 transition-colors hover:bg-green-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-700"
        >
          <RefreshCw size={18} aria-hidden="true" /> Changer de numéro
        </button>
      </section>
    );
  }

  return (
    <section aria-labelledby="own-phone-verify-title" className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4">
      <h3 id="own-phone-verify-title" className="text-base font-bold text-gray-900">
        {changing ? 'Nouveau numéro' : 'Vérifiez votre numéro'}
      </h3>
      <p className="text-sm text-gray-700">
        Pour vous connecter avec votre numéro et retrouver les commandes passées sans compte.
      </p>
      <div>
        <label htmlFor="own-phone" className="mb-1 block text-sm font-semibold text-gray-800">Numéro de téléphone (WhatsApp)</label>
        <MaliPhoneInput id="own-phone" value={phone} onChange={setPhone} required />
      </div>
      <PhoneCodeBox
        code={phoneCode}
        phoneReady={phone.replace(/\D/g, '').length >= 11}
        inputId="own-phone-code"
        title="Code de vérification"
        description="Nous vous envoyons un code à 6 chiffres sur WhatsApp."
        verifyLabel="Vérifier mon numéro"
      />
      {changing ? (
        <button
          type="button"
          onClick={() => { setChanging(false); setPhone(''); }}
          className="min-h-11 rounded-xl px-3 text-sm font-bold text-gray-700 hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-500"
        >
          Annuler
        </button>
      ) : null}
    </section>
  );
}
