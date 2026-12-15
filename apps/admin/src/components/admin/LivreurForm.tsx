// Création et modification d'un livreur, en quatre étapes.
import { useEffect, useState } from 'react';
import { apiGetLivreurVerification } from '@lumoo/core';
import type { User } from '@lumoo/core';
import { CheckField, Field, FileField, FormModal, Input, PasswordInput, PhoneField, Textarea } from './form';

const EMPTY = {
  name: '',
  email: '',
  phone: '',
  address: '',
  password: '',
  profilePhoto: null as File | null,
  identityDocument: null as File | null,
  guarantorName: '',
  guarantorAddress: '',
  guarantorPhone: '',
  guarantorIdentityDocument: null as File | null,
  guarantorConsent: false,
};
export type LivreurFormValues = typeof EMPTY;

type StoredDocument = { url: string; isPdf: boolean } | null;

export default function LivreurForm({ livreur, onClose, onSave }: {
  /** Absent : création. */
  livreur?: User;
  onClose: () => void;
  onSave: (values: LivreurFormValues) => Promise<void>;
}) {
  const [form, setForm] = useState<LivreurFormValues>(() => livreur
    ? { ...EMPTY, name: livreur.name, email: livreur.email, phone: livreur.phone, address: livreur.address ?? '' }
    : EMPTY);
  const set = <K extends keyof LivreurFormValues>(key: K) => (value: LivreurFormValues[K]) => setForm((f) => ({ ...f, [key]: value }));
  const [documents, setDocuments] = useState<{ courier: StoredDocument; guarantor: StoredDocument }>({ courier: null, guarantor: null });
  const [loading, setLoading] = useState(!!livreur);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);

  const livreurId = livreur?.id;
  useEffect(() => {
    if (!livreurId) return;
    let cancelled = false;
    setLoading(true);
    setLoadError('');
    apiGetLivreurVerification(livreurId)
      .then((data) => {
        if (cancelled || !data) return; // pas encore de dossier : à compléter
        setForm((f) => ({
          ...f,
          guarantorName: data.guarantorName,
          guarantorAddress: data.guarantorAddress,
          guarantorPhone: data.guarantorPhone,
          guarantorConsent: data.guarantorConsent,
        }));
        setDocuments({ courier: data.identityDocument ?? null, guarantor: data.guarantorIdentityDocument ?? null });
      })
      .catch(() => { if (!cancelled) setLoadError("Le dossier d'identité n'a pas pu être chargé. Fermez cette fenêtre et réessayez avant de modifier le livreur."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [livreurId]);

  const save = async () => {
    setSaving(true);
    try {
      await onSave({ ...form, phone: form.phone.trim() });
    } finally {
      setSaving(false);
    }
  };

  const loadingText = <p role="status" className="text-sm text-ink-soft">Chargement du dossier…</p>;

  return (
    <FormModal
      title={livreur ? `Modifier ${livreur.name}` : 'Nouveau livreur'}
      editing={!!livreur}
      submitLabel={livreur ? 'Enregistrer' : 'Créer le livreur'}
      busyLabel={livreur ? 'Enregistrement…' : 'Création…'}
      busy={saving}
      blocked={loading || !!loadError}
      notice={loadError}
      onSubmit={save}
      onClose={onClose}
      steps={[
        {
          title: 'Identité',
          content: (
            <div className="grid gap-3 sm:gap-4 sm:grid-cols-2">
              <Field id="livreur-name" label="Nom complet" required className="sm:col-span-2">
                <Input value={form.name} onChange={set('name')} minLength={2} maxLength={120} placeholder="Prénom et nom" />
              </Field>
              <Field id="livreur-phone" label="Téléphone" required><PhoneField value={form.phone} onChange={set('phone')} /></Field>
              <Field id="livreur-email" label="Adresse e-mail" required>
                <Input type="email" value={form.email} onChange={set('email')} maxLength={254} placeholder="nom@exemple.com" />
              </Field>
              <Field id="livreur-address" label="Adresse complète" required className="sm:col-span-2">
                <Textarea value={form.address} onChange={set('address')} minLength={5} maxLength={500} placeholder="Ville, quartier, rue et point de repère" />
              </Field>
            </div>
          ),
        },
        {
          title: 'Compte',
          content: (
            <div className="grid gap-3 sm:gap-4">
              <Field
                id="livreur-password"
                label={livreur ? 'Nouveau mot de passe' : 'Mot de passe'}
                required={!livreur}
                hint={livreur ? "Laissez vide pour garder l'actuel. Sinon, 8 caractères minimum, avec une lettre et un chiffre." : '8 caractères minimum, avec au moins une lettre et un chiffre.'}
              >
                <PasswordInput value={form.password} onChange={set('password')} />
              </Field>
              <FileField
                id="livreur-photo" label="Photo de profil" kind="image" maxMb={2}
                file={form.profilePhoto} onFile={set('profilePhoto')}
                current={livreur?.avatar.startsWith('http') ? livreur.avatar : undefined}
              />
            </div>
          ),
        },
        {
          title: 'Garant',
          content: loading ? loadingText : (
            <div className="grid gap-3 sm:gap-4 sm:grid-cols-2">
              <Field id="garant-name" label="Nom complet du garant" required>
                <Input value={form.guarantorName} onChange={set('guarantorName')} minLength={2} maxLength={120} placeholder="Prénom et nom" />
              </Field>
              <Field id="garant-phone" label="Téléphone du garant" required><PhoneField value={form.guarantorPhone} onChange={set('guarantorPhone')} /></Field>
              <Field id="garant-address" label="Adresse complète du garant" required className="sm:col-span-2">
                <Textarea value={form.guarantorAddress} onChange={set('guarantorAddress')} minLength={5} maxLength={500} placeholder="Ville, quartier, rue et point de repère" />
              </Field>
            </div>
          ),
        },
        {
          title: 'Justificatifs',
          content: loading ? loadingText : (
            <div className="grid gap-3 sm:gap-4">
              <div className="grid gap-3 sm:gap-4 sm:grid-cols-2">
                <FileField
                  id="livreur-identity" label="Pièce d'identité du livreur" required kind="document" maxMb={5}
                  file={form.identityDocument} onFile={set('identityDocument')}
                  current={documents.courier?.url} currentIsPdf={documents.courier?.isPdf}
                />
                <FileField
                  id="garant-identity" label="Pièce d'identité du garant" required kind="document" maxMb={5}
                  file={form.guarantorIdentityDocument} onFile={set('guarantorIdentityDocument')}
                  current={documents.guarantor?.url} currentIsPdf={documents.guarantor?.isPdf}
                />
              </div>
              <p className="text-[0.8125rem] text-ink-soft">Documents privés, visibles uniquement par les administrateurs.</p>
              <CheckField
                id="garant-consent" required checked={form.guarantorConsent} onChange={set('guarantorConsent')}
                label="J'ai informé le garant que ses coordonnées et sa pièce d'identité sont conservées et utilisées pour ce dossier."
              />
            </div>
          ),
        },
      ]}
    />
  );
}
