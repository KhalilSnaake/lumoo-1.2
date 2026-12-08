// Onglet Livreurs — extrait de AdminPanel.tsx (un fichier par onglet, chargé à la demande).
import { useState, useRef, useEffect } from 'react';
import { useOrders, useAuth, apiGetLivreurVerification, formatPhone } from '@lumoo/core';
import type { Order, OrderStatus, User, LivreurUpdateInput } from '@lumoo/core';
import { useToast } from '../../context/ToastContext';
import PhoneInput from '../PhoneInput';
import { statusLabels, Modal } from './shared';

function IdentityDocumentField({
  id,
  label,
  file,
  onChange,
}: {
  id: string;
  label: string;
  file: File | null;
  onChange: (file: File | null) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold text-gray-700">{label}</label>
      <input
        id={id}
        type="file"
        accept="image/jpeg,image/png,application/pdf,.jpg,.jpeg,.png,.pdf"
        required
        onChange={event => onChange(event.target.files?.[0] ?? null)}
        className="block min-h-11 w-full cursor-pointer rounded-xl border border-gray-200 bg-gray-50 text-sm text-gray-700 file:mr-3 file:min-h-11 file:border-0 file:bg-green-50 file:px-3 file:font-semibold file:text-green-800 focus:outline-none focus:ring-2 focus:ring-green-500"
      />
      <p className="mt-1 truncate text-xs text-gray-600">{file ? file.name : 'PDF, JPEG ou PNG — 5 Mo maximum'}</p>
    </div>
  );
}

function LivreurPhotoField({
  file,
  onChange,
  currentPhoto,
  id = 'new-livreur-photo',
}: {
  file: File | null;
  onChange: (file: File | null) => void;
  currentPhoto?: string;
  id?: string;
}) {
  const [previewUrl, setPreviewUrl] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl('');
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  return (
    <div className="sm:col-span-2">
      <label htmlFor={id} className="mb-1 block text-sm font-semibold text-gray-700">Photo de profil</label>
      <div className="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-gray-50 p-3 sm:flex-row sm:items-center">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-gray-200 bg-white text-2xl font-black text-green-700">
          {previewUrl
            ? <img src={previewUrl} alt="Aperçu de la nouvelle photo de profil" className="h-full w-full object-cover" />
            : currentPhoto
              ? <img src={currentPhoto} alt="Photo de profil actuelle" className="h-full w-full object-cover" />
              : 'L'}
        </div>
        <div className="min-w-0 flex-1">
          <input
            ref={inputRef}
            id={id}
            type="file"
            accept="image/jpeg,image/png,.jpg,.jpeg,.png"
            onChange={event => onChange(event.target.files?.[0] ?? null)}
            className="block min-h-11 w-full cursor-pointer rounded-xl border border-gray-200 bg-white text-sm text-gray-700 file:mr-3 file:min-h-11 file:border-0 file:bg-green-50 file:px-3 file:font-semibold file:text-green-800 focus:outline-none focus:ring-2 focus:ring-green-500"
          />
          <p className="mt-1 truncate text-xs text-gray-600">{file ? file.name : currentPhoto ? 'Laisser vide pour conserver la photo actuelle · JPEG ou PNG · 2 Mo maximum' : 'Facultatif · JPEG ou PNG · 2 Mo maximum'}</p>
        </div>
        {file && (
          <button type="button" onClick={() => { onChange(null); if (inputRef.current) inputRef.current.value = ''; }} className="min-h-11 rounded-xl px-3 text-sm font-semibold text-red-700 transition-colors hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-500">
            Retirer la photo
          </button>
        )}
      </div>
    </div>
  );
}

function IdentityDocumentPreview({
  url,
  label,
  isPdf,
}: {
  url: string;
  label: string;
  isPdf: boolean;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
      {isPdf
        ? <iframe title={`Aperçu : ${label}`} src={url} loading="lazy" className="h-56 w-full" />
        : <img src={url} alt={`Aperçu : ${label}`} loading="lazy" className="max-h-56 w-full object-contain" />}
      <a href={url} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center justify-center border-t border-gray-100 px-3 text-sm font-semibold text-green-800 underline decoration-green-300 underline-offset-2 hover:bg-green-50 focus:outline-none focus:ring-2 focus:ring-green-600">
        Ouvrir le justificatif
      </a>
    </div>
  );
}

function ReplaceIdentityDocumentField({
  id,
  label,
  file,
  hasCurrentDocument,
  required = false,
  previewUrl,
  isPdf,
  onChange,
}: {
  id: string;
  label: string;
  file: File | null;
  hasCurrentDocument: boolean;
  required?: boolean;
  previewUrl?: string;
  isPdf?: boolean;
  onChange: (file: File | null) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold text-gray-700">{label}</label>
      {previewUrl && (
        <div className="mb-2"><IdentityDocumentPreview url={previewUrl} label={label} isPdf={Boolean(isPdf)} /></div>
      )}
      <input
        id={id}
        type="file"
        accept="image/jpeg,image/png,application/pdf,.jpg,.jpeg,.png,.pdf"
        required={required && !hasCurrentDocument}
        onChange={event => onChange(event.target.files?.[0] ?? null)}
        className="block min-h-11 w-full cursor-pointer rounded-xl border border-gray-200 bg-white text-sm text-gray-700 file:mr-3 file:min-h-11 file:border-0 file:bg-green-50 file:px-3 file:font-semibold file:text-green-800 focus:outline-none focus:ring-2 focus:ring-green-500"
      />
      <p className="mt-1 text-xs text-gray-600">
        {file ? file.name : hasCurrentDocument ? 'Document actuel conservé si aucun nouveau fichier n’est choisi.' : 'Aucun document actuellement enregistré.'}
        {' '}PDF, JPEG ou PNG · 5 Mo maximum
      </p>
    </div>
  );
}

function LivreurEditModal({
  livreur,
  onClose,
  onSave,
}: {
  livreur: User;
  onClose: () => void;
  onSave: (input: LivreurUpdateInput) => Promise<void>;
}) {
  const [form, setForm] = useState({
    name: livreur.name,
    email: livreur.email,
    phone: livreur.phone,
    address: livreur.address ?? '',
    password: '',
    profilePhoto: null as File | null,
    identityDocument: null as File | null,
    guarantorName: '',
    guarantorAddress: '',
    guarantorPhone: '',
    guarantorIdentityDocument: null as File | null,
    guarantorConsent: false,
  });
  const [hasCourierDocument, setHasCourierDocument] = useState(false);
  const [hasGuarantorDocument, setHasGuarantorDocument] = useState(false);
  const [hasVerificationRecord, setHasVerificationRecord] = useState(false);
  const [documentPreviews, setDocumentPreviews] = useState<{
    courier: { url: string; isPdf: boolean } | null;
    guarantor: { url: string; isPdf: boolean } | null;
  }>({ courier: null, guarantor: null });
  const [documentPreviewError, setDocumentPreviewError] = useState('');
  const [loadingVerification, setLoadingVerification] = useState(true);
  const [verificationError, setVerificationError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const loadVerification = async () => {
      setLoadingVerification(true);
      setVerificationError('');
      let data;
      try {
        data = await apiGetLivreurVerification(livreur.id);
      } catch {
        if (cancelled) return;
        setVerificationError('Le dossier d’identité ne peut pas être chargé. Réessayez avant de modifier le livreur.');
        setLoadingVerification(false);
        return;
      }
      if (cancelled) return;
      if (!data) {
        setForm(current => ({
          ...current,
          guarantorName: '',
          guarantorAddress: '',
          guarantorPhone: '',
          guarantorConsent: false,
        }));
        setHasCourierDocument(false);
        setHasGuarantorDocument(false);
        setHasVerificationRecord(false);
      } else {
        setHasVerificationRecord(true);
        setForm(current => ({
          ...current,
          guarantorName: data.guarantorName,
          guarantorAddress: data.guarantorAddress,
          guarantorPhone: data.guarantorPhone,
          guarantorConsent: data.guarantorConsent,
        }));
        setHasCourierDocument(Boolean(data.identityDocument));
        setHasGuarantorDocument(Boolean(data.guarantorIdentityDocument));
        if (data.identityDocument && data.guarantorIdentityDocument) {
          setDocumentPreviews({ courier: data.identityDocument, guarantor: data.guarantorIdentityDocument });
        } else if (data.identityDocument || data.guarantorIdentityDocument) {
          setDocumentPreviewError('Les aperçus ne sont pas disponibles pour le moment. Vous pouvez toujours remplacer les documents.');
        }
      }
      setLoadingVerification(false);
    };
    void loadVerification().catch(error => {
      if (cancelled) return;
      console.error('Unexpected error while loading livreur details for editing.', error);
      setVerificationError('Une erreur empêche le chargement du dossier d’identité.');
      setLoadingVerification(false);
    });
    return () => { cancelled = true; };
  }, [livreur.id]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving || loadingVerification || verificationError) return;
    setSaving(true);
    try {
      await onSave({
        ...form,
        phone: form.phone.trim(),
        password: form.password || undefined,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title="Modifier les informations du livreur" onClose={saving ? () => undefined : onClose} size="xl">
      <form onSubmit={handleSubmit} className="space-y-4 px-1">
        <section className="space-y-4 rounded-2xl border border-gray-200 p-4">
          <div>
            <h4 className="font-bold text-gray-900">Coordonnées et compte</h4>
            <p className="mt-1 text-sm text-gray-600">Modifiez les informations utilisées pour contacter et connecter le livreur.</p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="edit-livreur-name" className="mb-1 block text-sm font-semibold text-gray-700">Nom complet</label>
              <input id="edit-livreur-name" type="text" value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} autoComplete="name" minLength={2} maxLength={120} required className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-base outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100" />
            </div>
            <div>
              <label htmlFor="edit-livreur-email" className="mb-1 block text-sm font-semibold text-gray-700">Adresse e-mail</label>
              <input id="edit-livreur-email" type="email" value={form.email} onChange={event => setForm({ ...form, email: event.target.value })} autoComplete="email" maxLength={254} required className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-base outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100" />
            </div>
            <div>
              <label htmlFor="edit-livreur-phone" className="mb-1 block text-sm font-semibold text-gray-700">Téléphone</label>
              <PhoneInput international={false} id="edit-livreur-phone" value={form.phone} onChange={phone => setForm({ ...form, phone })} required />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="edit-livreur-address" className="mb-1 block text-sm font-semibold text-gray-700">Adresse complète</label>
              <textarea id="edit-livreur-address" value={form.address} onChange={event => setForm({ ...form, address: event.target.value })} autoComplete="street-address" minLength={5} maxLength={500} rows={2} required className="w-full resize-y rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-base outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100" />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="edit-livreur-password" className="mb-1 block text-sm font-semibold text-gray-700">Nouveau mot de passe <span className="font-normal text-gray-600">(facultatif)</span></label>
              <input id="edit-livreur-password" type="password" value={form.password} onChange={event => setForm({ ...form, password: event.target.value })} autoComplete="new-password" minLength={8} maxLength={128} placeholder="Laisser vide pour ne pas le modifier" className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-base outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100" />
              <p className="mt-1 text-xs text-gray-600">8 caractères minimum. Le mot de passe actuel n’est jamais affiché.</p>
            </div>
            <LivreurPhotoField
              id="edit-livreur-photo"
              file={form.profilePhoto}
              currentPhoto={livreur.avatar.startsWith('http') ? livreur.avatar : undefined}
              onChange={profilePhoto => setForm({ ...form, profilePhoto })}
            />
          </div>
        </section>

        <section className="space-y-4 rounded-2xl border border-gray-200 p-4">
          <div>
            <h4 className="font-bold text-gray-900">{hasVerificationRecord ? 'Garant et justificatifs d’identité' : 'Ajouter le dossier d’identité'}</h4>
            <p className="mt-1 text-sm text-gray-600">
              {hasVerificationRecord
                ? 'Les administrateurs autorisés peuvent consulter ces justificatifs. Choisissez un nouveau fichier pour remplacer le document enregistré.'
                : 'Aucun dossier n’est enregistré pour ce livreur. Complétez les informations du garant et ajoutez les deux justificatifs pour créer son dossier.'}
            </p>
          </div>
          {loadingVerification ? (
            <p className="text-sm text-gray-600" role="status">Chargement du dossier…</p>
          ) : verificationError ? (
            <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">{verificationError}</p>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="edit-guarantor-name" className="mb-1 block text-sm font-semibold text-gray-700">Nom complet du garant</label>
                  <input id="edit-guarantor-name" type="text" value={form.guarantorName} onChange={event => setForm({ ...form, guarantorName: event.target.value })} minLength={2} maxLength={120} required className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-base outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100" />
                </div>
                <div>
                  <label htmlFor="edit-guarantor-phone" className="mb-1 block text-sm font-semibold text-gray-700">Téléphone du garant</label>
                  <PhoneInput international={false} id="edit-guarantor-phone" value={form.guarantorPhone} onChange={guarantorPhone => setForm({ ...form, guarantorPhone })} required />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="edit-guarantor-address" className="mb-1 block text-sm font-semibold text-gray-700">Adresse complète du garant</label>
                  <textarea id="edit-guarantor-address" value={form.guarantorAddress} onChange={event => setForm({ ...form, guarantorAddress: event.target.value })} minLength={5} maxLength={500} rows={2} required className="w-full resize-y rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-base outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100" />
                </div>
                <ReplaceIdentityDocumentField id="edit-livreur-identity" label="Pièce d’identité du livreur" file={form.identityDocument} hasCurrentDocument={hasCourierDocument} required={!hasVerificationRecord} previewUrl={documentPreviews.courier?.url} isPdf={documentPreviews.courier?.isPdf} onChange={identityDocument => setForm({ ...form, identityDocument })} />
                <ReplaceIdentityDocumentField id="edit-guarantor-identity" label="Pièce d’identité du garant" file={form.guarantorIdentityDocument} hasCurrentDocument={hasGuarantorDocument} required={!hasVerificationRecord} previewUrl={documentPreviews.guarantor?.url} isPdf={documentPreviews.guarantor?.isPdf} onChange={guarantorIdentityDocument => setForm({ ...form, guarantorIdentityDocument })} />
              </div>
              {documentPreviewError && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900" role="status">{documentPreviewError}</p>}
              <label className="flex min-h-11 items-start gap-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-950">
                <input type="checkbox" checked={form.guarantorConsent} onChange={event => setForm({ ...form, guarantorConsent: event.target.checked })} required className="mt-1 h-4 w-4 accent-green-600 focus:ring-2 focus:ring-green-600" />
                <span>Je confirme que le garant a été informé de l’utilisation de ses données personnelles.</span>
              </label>
            </>
          )}
        </section>

        <div className="sticky bottom-0 flex flex-col-reverse gap-3 border-t border-gray-200 bg-white py-3 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} disabled={saving} className="min-h-11 rounded-xl border border-gray-300 px-5 text-sm font-bold text-gray-700 transition-colors hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-500 disabled:opacity-60">Annuler</button>
          <button type="submit" disabled={saving || loadingVerification || Boolean(verificationError)} className="min-h-11 rounded-xl bg-green-700 px-5 text-sm font-bold text-white transition-colors hover:bg-green-800 focus:outline-none focus:ring-2 focus:ring-green-600 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60">
            {saving ? 'Enregistrement…' : 'Enregistrer les modifications'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function LivreursTab() {
  const { users, updateUser, createUser, updateLivreur, deleteLivreur, isAdmin } = useAuth();
  const { orders } = useOrders();
  const { showToast } = useToast();
  const [showAdd, setShowAdd] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [newLivreur, setNewLivreur] = useState({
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
  });
  const [selectedLivreur, setSelectedLivreur] = useState<User | null>(null);
  const [editingLivreur, setEditingLivreur] = useState<User | null>(null);
  const [deletingLivreur, setDeletingLivreur] = useState<User | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const livreurs = users.filter(u => u.role === 'livreur');

  const closeAdd = () => {
    setShowAdd(false);
    setNewLivreur({
      name: '',
      email: '',
      phone: '',
      address: '',
      password: '',
      profilePhoto: null,
      identityDocument: null,
      guarantorName: '',
      guarantorAddress: '',
      guarantorPhone: '',
      guarantorIdentityDocument: null,
      guarantorConsent: false,
    });
  };

  const handleCreate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isAdmin || isCreating) return;
    if (!newLivreur.identityDocument || !newLivreur.guarantorIdentityDocument) {
      showToast('Ajoutez les pièces d’identité du livreur et du garant.', 'error');
      return;
    }
    if (!newLivreur.guarantorConsent) {
      showToast('Confirmez que le garant a été informé de l’utilisation de ses données.', 'error');
      return;
    }

    setIsCreating(true);
    try {
      const created = await createUser(
        {
          name: newLivreur.name,
          email: newLivreur.email,
          phone: newLivreur.phone,
          password: newLivreur.password,
          role: 'livreur',
          address: newLivreur.address,
        },
        {
          profilePhoto: newLivreur.profilePhoto,
          identityDocument: newLivreur.identityDocument,
          guarantorName: newLivreur.guarantorName,
          guarantorAddress: newLivreur.guarantorAddress,
          guarantorPhone: newLivreur.guarantorPhone,
          guarantorIdentityDocument: newLivreur.guarantorIdentityDocument,
          guarantorConsent: newLivreur.guarantorConsent,
        },
      );
      if (!created) throw new Error('Impossible de créer le compte livreur.');
      showToast('Compte livreur créé ✅');
      closeAdd();
    } catch (error) {
      showToast('Erreur : ' + (error instanceof Error ? error.message : 'Impossible de créer le compte livreur.'), 'error');
    } finally {
      setIsCreating(false);
    }
  };

  const handleUpdate = async (input: LivreurUpdateInput) => {
    if (!editingLivreur || !isAdmin) return;
    try {
      await updateLivreur(editingLivreur.id, input);
      showToast('Livreur mis à jour ✅');
      setEditingLivreur(null);
    } catch (error) {
      showToast('Erreur : ' + (error instanceof Error ? error.message : 'Impossible de modifier le livreur.'), 'error');
    }
  };

  const handleDelete = async () => {
    if (!deletingLivreur || !isAdmin || isDeleting) return;
    setIsDeleting(true);
    try {
      const warning = await deleteLivreur(deletingLivreur.id);
      showToast(warning ?? `Le compte de ${deletingLivreur.name} a été supprimé.`, warning ? 'error' : undefined);
      if (selectedLivreur?.id === deletingLivreur.id) setSelectedLivreur(null);
      setDeletingLivreur(null);
    } catch (error) {
      showToast('Erreur : ' + (error instanceof Error ? error.message : 'Impossible de supprimer le livreur.'), 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-4">
      <div className="flex justify-between items-center"><h3 className="font-bold text-gray-800">🛵 {livreurs.length} livreurs</h3>{isAdmin && <button onClick={() => setShowAdd(true)} className="px-4 py-2 bg-orange-600 text-white text-xs font-bold rounded-xl shadow-lg flex items-center gap-1.5"><svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M12 6v12m6-6H6" /></svg>Nouveau livreur</button>}</div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {livreurs.map(l => {
          const count = orders.filter(o => o.livreurId === l.id).length;
          return (
            <article key={l.id} className={`overflow-hidden rounded-2xl border bg-white shadow-sm transition-shadow hover:shadow-md ${l.blocked ? 'border-red-200' : 'border-gray-200'}`}>
              <div className={`h-2 ${l.blocked ? 'bg-red-500' : 'bg-gradient-to-r from-green-500 to-emerald-600'}`} />
              <div className="p-5">
                <button
                  type="button"
                  onClick={() => setSelectedLivreur(l)}
                  aria-label={`Afficher les informations de ${l.name} et de son garant`}
                  aria-haspopup="dialog"
                  className="w-full rounded-xl text-left transition-colors hover:bg-green-50/70 focus:outline-none focus:ring-2 focus:ring-green-600 focus:ring-offset-2"
                >
                  <div className="flex items-start gap-4 p-1">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-gray-200 bg-green-50 text-xl font-black text-green-800">
                      {l.avatar.startsWith('http')
                        ? <img src={l.avatar} alt="" loading="lazy" className="h-full w-full object-cover" />
                        : l.name.trim().charAt(0).toLocaleUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="truncate font-bold text-gray-900">{l.name}</h4>
                        <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${l.blocked ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>
                          {l.blocked ? 'Bloqué' : 'Actif'}
                        </span>
                      </div>
                      <p className="mt-1 break-all text-sm text-gray-700">{formatPhone(l.phone)}</p>
                      <p className="mt-1 line-clamp-2 min-h-10 text-sm text-gray-600">{l.address || 'Adresse non renseignée'}</p>
                    </div>
                  </div>
                  <div className="mt-3 flex min-h-11 items-center justify-between border-t border-gray-100 px-1 pt-2">
                    <span className="text-sm font-semibold text-gray-700">{count} livraison{count === 1 ? '' : 's'}</span>
                    <span className="text-sm font-bold text-green-800">Voir le dossier</span>
                  </div>
                </button>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => updateUser(l.id, { blocked: !l.blocked })} className={`min-h-11 rounded-xl px-3 text-sm font-bold transition-colors focus:outline-none focus:ring-2 ${l.blocked ? 'bg-green-50 text-green-800 hover:bg-green-100 focus:ring-green-600' : 'bg-amber-50 text-amber-900 hover:bg-amber-100 focus:ring-amber-600'}`}>
                    {l.blocked ? 'Réactiver' : 'Bloquer'}
                  </button>
                  <button type="button" onClick={() => setEditingLivreur(l)} className="min-h-11 rounded-xl bg-gray-100 px-3 text-sm font-bold text-gray-800 transition-colors hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-gray-500">
                    Modifier
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setDeletingLivreur(l)}
                      className="col-span-2 flex min-h-11 items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 text-sm font-bold text-red-800 transition-colors hover:bg-red-100 focus:outline-none focus:ring-2 focus:ring-red-600 focus:ring-offset-2"
                    >
                      <svg aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M9 7V4h6v3m-12 0h18" />
                      </svg>
                      Supprimer le livreur
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {editingLivreur && (
        <LivreurEditModal livreur={editingLivreur} onClose={() => setEditingLivreur(null)} onSave={handleUpdate} />
      )}

      {selectedLivreur && (
        <LivreurOrdersModal
          livreur={selectedLivreur}
          onClose={() => setSelectedLivreur(null)}
          onEdit={() => {
            setEditingLivreur(selectedLivreur);
            setSelectedLivreur(null);
          }}
        />
      )}
      {isAdmin && deletingLivreur && (
        <Modal
          title="Confirmer la suppression"
          onClose={() => {
            if (!isDeleting) setDeletingLivreur(null);
          }}
          size="sm"
        >
          <div role="alertdialog" aria-modal="true" aria-labelledby="delete-livreur-title" aria-describedby="delete-livreur-description">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-700">
              <svg aria-hidden="true" className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v4m0 4h.01M10.29 3.86l-8.2 14.2A2 2 0 003.82 21h16.36a2 2 0 001.73-2.94l-8.2-14.2a2 2 0 00-3.42 0z" />
              </svg>
            </div>
            <h4 id="delete-livreur-title" className="mt-4 text-center text-lg font-bold text-gray-900">
              Supprimer {deletingLivreur.name} ?
            </h4>
            <p id="delete-livreur-description" className="mt-2 text-center text-sm leading-6 text-gray-700">
              Son compte et ses justificatifs d’identité seront supprimés. Ses commandes seront conservées, mais ne seront plus attribuées à un livreur. Cette action est irréversible.
            </p>
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setDeletingLivreur(null)}
                disabled={isDeleting}
                className="min-h-11 rounded-xl border border-gray-300 px-4 text-sm font-bold text-gray-700 transition-colors hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={isDeleting}
                className="min-h-11 rounded-xl bg-red-700 px-4 text-sm font-bold text-white transition-colors hover:bg-red-800 focus:outline-none focus:ring-2 focus:ring-red-600 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isDeleting ? 'Suppression…' : 'Confirmer la suppression'}
              </button>
            </div>
          </div>
        </Modal>
      )}
      {isAdmin && showAdd && (
        <Modal title="Nouveau livreur" onClose={closeAdd} size="lg">
          <form onSubmit={handleCreate} className="space-y-4">
            <section className="space-y-4 rounded-2xl border border-gray-200 p-4">
              <h4 className="font-bold text-gray-800">Informations du livreur</h4>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="new-livreur-name" className="mb-1 block text-sm font-semibold text-gray-700">Nom complet</label>
                  <input id="new-livreur-name" type="text" value={newLivreur.name} onChange={e => setNewLivreur({ ...newLivreur, name: e.target.value })} autoComplete="name" minLength={2} maxLength={120} required className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-base outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100" />
                </div>
                <div>
                  <label htmlFor="new-livreur-email" className="mb-1 block text-sm font-semibold text-gray-700">Adresse e-mail</label>
                  <input id="new-livreur-email" type="email" value={newLivreur.email} onChange={e => setNewLivreur({ ...newLivreur, email: e.target.value })} autoComplete="email" maxLength={254} required className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-base outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100" />
                </div>
                <div>
                  <label htmlFor="new-livreur-phone" className="mb-1 block text-sm font-semibold text-gray-700">Téléphone</label>
                  <PhoneInput international={false} id="new-livreur-phone" value={newLivreur.phone} onChange={phone => setNewLivreur({ ...newLivreur, phone })} required />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="new-livreur-address" className="mb-1 block text-sm font-semibold text-gray-700">Adresse complète du livreur</label>
                  <textarea id="new-livreur-address" value={newLivreur.address} onChange={e => setNewLivreur({ ...newLivreur, address: e.target.value })} autoComplete="street-address" minLength={5} maxLength={500} rows={2} required className="w-full resize-y rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-base outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100" />
                </div>
                <LivreurPhotoField
                  file={newLivreur.profilePhoto}
                  onChange={profilePhoto => setNewLivreur({ ...newLivreur, profilePhoto })}
                />
                <div>
                  <label htmlFor="new-livreur-password" className="mb-1 block text-sm font-semibold text-gray-700">Mot de passe initial</label>
                  <input id="new-livreur-password" type="password" value={newLivreur.password} onChange={e => setNewLivreur({ ...newLivreur, password: e.target.value })} autoComplete="new-password" minLength={8} maxLength={128} required className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-base outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100" />
                  <p className="mt-1 text-xs text-gray-600">8 caractères minimum.</p>
                </div>
                <IdentityDocumentField
                  id="new-livreur-identity"
                  label="Pièce d’identité du livreur"
                  file={newLivreur.identityDocument}
                  onChange={identityDocument => setNewLivreur({ ...newLivreur, identityDocument })}
                />
              </div>
            </section>

            <section className="space-y-4 rounded-2xl border border-gray-200 p-4">
              <h4 className="font-bold text-gray-800">Informations du garant</h4>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="new-guarantor-name" className="mb-1 block text-sm font-semibold text-gray-700">Nom complet</label>
                  <input id="new-guarantor-name" type="text" value={newLivreur.guarantorName} onChange={e => setNewLivreur({ ...newLivreur, guarantorName: e.target.value })} autoComplete="name" minLength={2} maxLength={120} required className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-base outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100" />
                </div>
                <div>
                  <label htmlFor="new-guarantor-phone" className="mb-1 block text-sm font-semibold text-gray-700">Téléphone</label>
                  <PhoneInput international={false} id="new-guarantor-phone" value={newLivreur.guarantorPhone} onChange={guarantorPhone => setNewLivreur({ ...newLivreur, guarantorPhone })} required />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="new-guarantor-address" className="mb-1 block text-sm font-semibold text-gray-700">Adresse complète</label>
                  <textarea id="new-guarantor-address" value={newLivreur.guarantorAddress} onChange={e => setNewLivreur({ ...newLivreur, guarantorAddress: e.target.value })} autoComplete="street-address" minLength={5} maxLength={500} rows={2} required className="w-full resize-y rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-base outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100" />
                </div>
                <IdentityDocumentField
                  id="new-guarantor-identity"
                  label="Pièce d’identité du garant"
                  file={newLivreur.guarantorIdentityDocument}
                  onChange={guarantorIdentityDocument => setNewLivreur({ ...newLivreur, guarantorIdentityDocument })}
                />
              </div>
            </section>

            <label className="flex items-start gap-3 rounded-xl bg-amber-50 p-3 text-sm text-gray-700">
              <input type="checkbox" checked={newLivreur.guarantorConsent} onChange={e => setNewLivreur({ ...newLivreur, guarantorConsent: e.target.checked })} required className="mt-1 h-4 w-4 accent-green-600" />
              <span>Je confirme avoir informé le garant de la collecte et de l’utilisation de ses coordonnées et de sa pièce d’identité pour le dossier du livreur.</span>
            </label>
            <p className="text-xs text-gray-600">Les justificatifs sont privés, limités à 5 Mo chacun et accessibles uniquement aux administrateurs autorisés. Formats acceptés : PDF, JPEG ou PNG.</p>

            <button type="submit" disabled={isCreating} className="w-full min-h-11 rounded-xl bg-green-700 px-4 py-3 text-base font-bold text-white transition-colors hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60">
              {isCreating ? 'Création en cours…' : 'Créer le compte livreur'}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}


function LivreurOrdersModal({ livreur, onClose, onEdit }: { livreur: User; onClose: () => void; onEdit: () => void }) {
  const { orders } = useOrders();
  const { isAdmin } = useAuth();
  const livreurOrders = orders.filter(o => o.livreurId === livreur.id);
  const fmt = (p: number) => p.toLocaleString('fr-FR');
  const grouped = livreurOrders.reduce((acc, o) => { if (!acc[o.status]) acc[o.status] = []; acc[o.status].push(o); return acc; }, {} as Record<OrderStatus, Order[]>);
  const displayStatuses: OrderStatus[] = ['en_livraison', 'en_preparation', 'confirmee', 'livree', 'annulee'];
  const courierDetails = [
    { label: 'E-mail', value: livreur.email || 'Non renseigné' },
    { label: 'Téléphone', value: livreur.phone || 'Non renseigné' },
    { label: 'Adresse', value: livreur.address || 'Non renseignée' },
    { label: 'Statut', value: livreur.blocked ? 'Bloqué' : 'Actif' },
  ];
  const [verification, setVerification] = useState<{
    guarantor_name: string;
    guarantor_address: string;
    guarantor_phone: string;
  } | null>(null);
  const [verificationDocuments, setVerificationDocuments] = useState<{
    courier: { url: string; isPdf: boolean };
    guarantor: { url: string; isPdf: boolean };
  } | null>(null);
  const [verificationLoading, setVerificationLoading] = useState(false);
  const [verificationError, setVerificationError] = useState('');

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;

    const loadVerification = async () => {
      setVerificationLoading(true);
      setVerificationError('');
      let data;
      try {
        data = await apiGetLivreurVerification(livreur.id);
      } catch {
        if (cancelled) return;
        setVerificationError('Les informations de vérification ne sont pas disponibles.');
        setVerificationLoading(false);
        return;
      }
      if (cancelled) return;
      if (!data) {
        setVerification(null);
        setVerificationDocuments(null);
        setVerificationLoading(false);
        return;
      }

      setVerification({
        guarantor_name: data.guarantorName,
        guarantor_address: data.guarantorAddress,
        guarantor_phone: data.guarantorPhone,
      });
      if (data.identityDocument && data.guarantorIdentityDocument) {
        setVerificationDocuments({ courier: data.identityDocument, guarantor: data.guarantorIdentityDocument });
      } else {
        setVerificationError('Les justificatifs ne peuvent pas être ouverts pour le moment.');
      }
      setVerificationLoading(false);
    };

    void loadVerification().catch(error => {
      if (cancelled) return;
      console.error('Unexpected error while loading livreur verification data.', error);
      setVerificationError('Une erreur empêche le chargement du dossier de vérification.');
      setVerificationLoading(false);
    });
    return () => { cancelled = true; };
  }, [isAdmin, livreur.id]);

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div role="dialog" aria-modal="true" aria-labelledby="livreur-dossier-title" className="bg-white rounded-3xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl animate-slide-up overflow-hidden">
        <div className="p-6 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl overflow-hidden bg-orange-100 flex items-center justify-center text-2xl border shadow-sm shrink-0">
              {livreur.avatar.startsWith('http')
                ? <img src={livreur.avatar} alt={`Photo de ${livreur.name}`} className="w-full h-full object-cover" />
                : <span className="text-lg font-black text-orange-800">{livreur.name.trim().charAt(0).toLocaleUpperCase()}</span>}
            </div>
            <div><h3 id="livreur-dossier-title" className="font-bold text-xl text-gray-800">Dossier de {livreur.name}</h3><p className="text-xs text-gray-600">{livreurOrders.length} commandes</p></div>
          </div>
          <button type="button" onClick={onClose} aria-label="Fermer le dossier du livreur" className="w-11 h-11 rounded-full bg-gray-100 hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-green-600 flex items-center justify-center transition-colors"><svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
        </div>
        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          <section className="rounded-2xl border border-gray-200 bg-white p-4">
            <h4 className="font-bold text-gray-900">Informations du livreur</h4>
            <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {courierDetails.map(detail => (
                <div key={detail.label} className="min-w-0">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-gray-600">{detail.label}</dt>
                  <dd className="mt-1 break-words text-sm text-gray-900">{detail.value}</dd>
                </div>
              ))}
            </dl>
          </section>
          {isAdmin && (
            <section className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
              <h4 className="font-bold text-gray-800">Dossier d’identité et garant</h4>
              {verificationLoading ? (
                <p className="mt-3 text-sm text-gray-600" role="status">Chargement du dossier…</p>
              ) : verificationError ? (
                <p className="mt-3 text-sm text-red-700" role="alert">{verificationError}</p>
              ) : verification ? (
                <div className="mt-3 space-y-3 text-sm">
                  <div>
                    <p className="font-semibold text-gray-700">Garant : {verification.guarantor_name}</p>
                    <p className="text-gray-600">{verification.guarantor_address}</p>
                    <p className="text-gray-600">{verification.guarantor_phone}</p>
                  </div>
                  <button type="button" onClick={onEdit} className="min-h-11 rounded-xl bg-green-700 px-4 text-sm font-bold text-white transition-colors hover:bg-green-800 focus:outline-none focus:ring-2 focus:ring-green-600 focus:ring-offset-2">
                    Modifier le livreur et son dossier
                  </button>
                  <div className="flex flex-wrap gap-3">
                    {verificationDocuments && (
                      <>
                        <a href={verificationDocuments.courier.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 font-semibold text-green-800 underline decoration-green-300 underline-offset-2 hover:bg-green-50 focus:outline-none focus:ring-2 focus:ring-green-600">
                          Ouvrir la pièce du livreur
                        </a>
                        <a href={verificationDocuments.guarantor.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 font-semibold text-green-800 underline decoration-green-300 underline-offset-2 hover:bg-green-50 focus:outline-none focus:ring-2 focus:ring-green-600">
                          Ouvrir la pièce du garant
                        </a>
                      </>
                    )}
                  </div>
                  {verificationDocuments && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <IdentityDocumentPreview url={verificationDocuments.courier.url} label="Pièce du livreur" isPdf={verificationDocuments.courier.isPdf} />
                      <IdentityDocumentPreview url={verificationDocuments.guarantor.url} label="Pièce du garant" isPdf={verificationDocuments.guarantor.isPdf} />
                    </div>
                  )}
                  <p className="text-xs text-gray-600">Consultation réservée aux administrateurs ; liens temporaires valables 5 minutes. Pour remplacer une pièce, utilisez « Modifier ».</p>
                </div>
              ) : (
                <div className="mt-3 space-y-3">
                  <p className="text-sm text-gray-700">Aucun dossier d’identité n’est enregistré pour ce livreur.</p>
                  <button type="button" onClick={onEdit} className="min-h-11 rounded-xl bg-green-700 px-4 text-sm font-bold text-white transition-colors hover:bg-green-800 focus:outline-none focus:ring-2 focus:ring-green-600 focus:ring-offset-2">
                    Ajouter son dossier d’identité
                  </button>
                </div>
              )}
            </section>
          )}
          {livreurOrders.length === 0 ? <div className="text-center py-12 text-gray-400"><p className="text-lg">Aucune commande</p></div> : 
            displayStatuses.map(status => {
              const list = grouped[status] || []; if (list.length === 0) return null;
              return (
                <div key={status} className="space-y-3">
                  <h4 className={`text-xs font-black uppercase tracking-widest flex items-center gap-2 ${statusLabels[status].color}`}><span className={`w-2 h-2 rounded-full`} style={{backgroundColor: 'currentColor'}} />{statusLabels[status].label} ({list.length})</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {list.map(o => (
                      <div key={o.id} className="bg-gray-50 border border-gray-100 rounded-2xl p-4 space-y-2">
                        <div className="flex justify-between items-start"><span className="text-[10px] font-mono font-bold text-gray-400">{o.id}</span></div>
                        <p className="text-sm font-bold text-gray-800">{o.customerName}</p>
                        <div className="pt-2 flex justify-between items-center border-t border-gray-200/50"><span className="text-xs font-bold text-green-600">{fmt(o.totalPrice)} F</span></div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          }
        </div>
      </div>
    </div>
  );
}
