import { useRef, useState } from 'react';
import { Camera, Pencil } from 'lucide-react';
import { apiUploadImage, errorMessage, formatPhone, useAuth } from '@lumoo/core';
import { useToast } from '../../context/ToastContext';
import AddressBookSection from '../profile/AddressBookSection';
import OwnPhoneVerification from '../profile/OwnPhoneVerification';
import { Field, Input, PasswordInput } from './form';
import { Avatar, Button, Page, PageHeader, Panel } from './ui';

/**
 * « Mon profil » de l'administrateur connecté (…/#/profil) : mêmes informations que la page
 * « Mon compte » de la boutique (identité, adresses de livraison, numéro vérifié), modifiables ici.
 */
export default function ProfilTab() {
  const { user, updateUser, updateOwnPassword } = useAuth();
  const { showToast } = useToast();
  const [editing, setEditing] = useState(false);

  if (!user) return null;
  const avatarUrl = user.avatar?.startsWith('http') ? user.avatar : undefined;

  return (
    <Page>
      <PageHeader title="Mon profil" description="Vos informations personnelles, vos adresses et votre numéro de connexion." />

      <div className="mx-auto max-w-4xl space-y-5">
        {editing ? (
          <ProfileForm
            onDone={() => setEditing(false)}
            save={async (data) => {
              const result = await updateUser(user.id, data.profile);
              if (!result) throw new Error('Les informations n’ont pas pu être enregistrées.');
              if (data.newPassword) await updateOwnPassword(data.currentPassword, data.newPassword);
              showToast('Profil mis à jour');
            }}
          />
        ) : (
          <Panel className="space-y-6 p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-5">
              <Avatar name={user.name} src={avatarUrl} className="h-20 w-20 text-2xl ring-4 ring-slate-50" />
              <div className="min-w-0">
                <h2 className="truncate text-2xl font-extrabold text-ink">{user.name}</h2>
                {user.email && <p className="mt-1 break-all text-sm font-medium text-ink-soft">{user.email}</p>}
                <p className="mt-1 text-sm font-medium text-ink">
                  {formatPhone(user.phone)}
                  {user.phoneVerified && <span className="ml-2 rounded-full bg-green-100 px-2 py-0.5 text-xs font-bold text-green-900">vérifié</span>}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-950">Administrateur</span>
                  {user.createdAt && (
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-ink-soft">
                      Inscrit le {new Date(user.createdAt).toLocaleDateString('fr-FR')}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <AddressBookSection />
            <OwnPhoneVerification />

            <Button variant="primary" icon={Pencil} onClick={() => setEditing(true)} className="min-h-12 w-full text-base">
              Modifier mes informations
            </Button>
          </Panel>
        )}
      </div>
    </Page>
  );
}

type SaveData = {
  profile: { name: string; avatar: string; email?: string };
  currentPassword: string;
  newPassword: string;
};

function ProfileForm({ onDone, save }: { onDone: () => void; save: (data: SaveData) => Promise<void> }) {
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email || user?.pendingEmail || '');
  const [avatar, setAvatar] = useState(user?.avatar ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  if (!user) return null;
  const avatarUrl = avatar.startsWith('http') ? avatar : undefined;

  const onPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { showToast('Image trop lourde (2 Mo maximum).', 'error'); return; }
    setUploading(true);
    try {
      // L'API vérifie le vrai type du fichier et redimensionne l'image.
      const url = await apiUploadImage('avatar', file, file.name);
      setAvatar(url);
      await updateUser(user.id, { avatar: url });
      showToast('Photo de profil mise à jour');
    } catch (err) {
      showToast(errorMessage(err, "La photo n'a pas pu être envoyée."), 'error');
    } finally {
      setUploading(false);
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) { setError('Saisissez votre nom complet.'); return; }
    if (newPassword && user.hasPassword && !currentPassword) { setError('Saisissez votre mot de passe actuel pour le changer.'); return; }
    const typed = email.trim().toLowerCase();
    const newPendingEmail = !user.email && typed && typed !== user.pendingEmail ? typed : undefined;
    setSaving(true);
    try {
      await save({ profile: { name: name.trim(), avatar, email: newPendingEmail }, currentPassword, newPassword });
      onDone();
    } catch (err) {
      setError(errorMessage(err, 'Impossible de mettre à jour le profil. Réessayez.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Panel className="p-5 sm:p-6">
      <form onSubmit={onSubmit} className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-ink">Modifier mes informations</h2>
            <p className="mt-1 text-sm text-ink-soft">Le numéro vérifié se change avec « Changer de numéro », sur votre profil.</p>
          </div>
          <Button onClick={onDone} disabled={saving}>Annuler</Button>
        </div>

        <div className="flex items-center gap-4">
          <Avatar name={name || user.name} src={avatarUrl} className="h-16 w-16 text-xl" />
          <input ref={fileRef} type="file" accept="image/*" onChange={onPhoto} className="hidden" />
          <Button icon={Camera} onClick={() => fileRef.current?.click()} disabled={uploading}>
            {uploading ? 'Envoi…' : avatarUrl ? 'Changer la photo' : 'Ajouter une photo'}
          </Button>
        </div>

        <Field id="profil-nom" label="Nom complet" required>
          <Input value={name} onChange={setName} maxLength={120} autoComplete="name" />
        </Field>

        {user.email ? (
          <Field id="profil-email" label="Adresse e-mail" hint="Non modifiable.">
            <Input value={user.email} readOnly />
          </Field>
        ) : (
          <Field id="profil-email" label="Adresse e-mail (facultatif)" hint={user.pendingEmail ? `En attente de confirmation : ouvrez le lien envoyé à ${user.pendingEmail}.` : 'Un lien de confirmation vous sera envoyé.'}>
            <Input type="email" value={email} onChange={setEmail} maxLength={254} autoComplete="email" />
          </Field>
        )}

        <fieldset className="space-y-4 rounded-2xl border border-line p-4">
          <legend className="px-1 text-sm font-bold text-ink">Mot de passe (laisser vide pour ne pas le changer)</legend>
          {user.hasPassword && (
            <Field id="profil-mdp-actuel" label="Mot de passe actuel">
              <Input type="password" value={currentPassword} onChange={setCurrentPassword} autoComplete="current-password" />
            </Field>
          )}
          <Field id="profil-mdp" label="Nouveau mot de passe" hint="8 caractères minimum, avec au moins une lettre et un chiffre.">
            <PasswordInput value={newPassword} onChange={setNewPassword} />
          </Field>
        </fieldset>

        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-error">{error}</p>}

        <Button type="submit" variant="primary" disabled={saving || uploading} className="min-h-12 w-full text-base">
          {saving ? 'Enregistrement…' : 'Enregistrer'}
        </Button>
      </form>
    </Panel>
  );
}
