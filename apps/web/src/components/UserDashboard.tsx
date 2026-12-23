import { useState, useEffect, useRef } from 'react';
import { useAuth, useOrders, orderDeliveryFeeText, apiGetLivreurOrders, apiConfirmDelivery, apiDeleteOwnAccount, apiUploadImage, errorMessage, formatPhone, ApiError, isValidPhone } from '@lumoo/core';
import type { Order, OrderStatus } from '@lumoo/core';
import { useToast } from '../context/ToastContext';
import Logo from './Logo';
import { OrangeMoneyLogo, MoovMoneyLogo, WaveLogo, CashLogo, OnlinePayLogo } from './PaymentLogos';
import OnlinePaymentBox from './OnlinePaymentBox';
import OrderDetailsModal from './OrderDetailsModal';
import { ChevronRight } from 'lucide-react';
import PhoneInput from './PhoneInput';
import OwnPhoneVerification from './OwnPhoneVerification';
import LocationPicker from './LocationPicker';
import AddressBookSection from './AddressBookSection';
import { SkeletonGroup, OrderCardSkeleton, repeat } from './Skeleton';
import CopyButton from './CopyButton';

const statusLabels: Record<OrderStatus, { label: string; color: string; bg: string; emoji: string }> = {
  en_attente: { label: 'En attente', color: 'text-yellow-700', bg: 'bg-yellow-100', emoji: '⏳' },
  confirmee: { label: 'Confirmée', color: 'text-blue-700', bg: 'bg-blue-100', emoji: '✅' },
  en_preparation: { label: 'En préparation', color: 'text-purple-700', bg: 'bg-purple-100', emoji: '📦' },
  en_livraison: { label: 'En livraison', color: 'text-orange-700', bg: 'bg-orange-100', emoji: '🚚' },
  livree: { label: 'Livrée', color: 'text-green-700', bg: 'bg-green-100', emoji: '🎉' },
  annulee: { label: 'Annulée', color: 'text-red-700', bg: 'bg-red-100', emoji: '❌' },
};

const paymentLogos = {
  orange_money: <OrangeMoneyLogo className="w-4 h-4" />,
  moov_money: <MoovMoneyLogo className="w-4 h-4" />,
  wave: <WaveLogo className="w-4 h-4" />,
  livraison: <CashLogo className="w-4 h-4" />,
  ngpay: <OnlinePayLogo className="w-4 h-4" />,
};

// Formulaire « Modifier mon profil » : une erreur par champ, affichée SOUS le champ (persistante),
// liée par aria-describedby, champ marqué aria-invalid, et focus ramené sur le premier champ en erreur.
type ProfileField = 'name' | 'email' | 'phone' | 'address' | 'city' | 'gps' | 'password' | 'current_password' | 'form';
type ProfileErrors = Partial<Record<ProfileField, string>>;

/** Ordre du formulaire : le focus va au premier champ en erreur. `form` = message général près du bouton. */
const PROFILE_FIELD_IDS: [ProfileField, string][] = [
  ['name', 'profile-name'],
  ['email', 'profile-email'],
  ['phone', 'profile-phone'],
  ['address', 'profile-address'],
  ['city', 'profile-city'],
  ['gps', 'profile-gps-title'],
  ['password', 'profile-password'],
  ['current_password', 'profile-current-password'],
  ['form', 'profile-form-error'],
];

/** Champs renvoyés par l'API (422) → champ du formulaire. */
const API_PROFILE_FIELDS: Record<string, ProfileField> = {
  name: 'name', email: 'email', phone: 'phone', address: 'address', city: 'city',
  gps_lat: 'gps', gps_lng: 'gps', avatar: 'form', password: 'password', current_password: 'current_password',
};

function profileErrorsFrom(err: unknown, fallback: string): ProfileErrors {
  const errors: ProfileErrors = {};
  if (err instanceof ApiError) {
    for (const [key, messages] of Object.entries(err.fieldErrors)) {
      const field = API_PROFILE_FIELDS[key];
      if (field && messages?.[0] && !errors[field]) errors[field] = messages[0];
    }
  }
  if (Object.keys(errors).length === 0) errors.form = errorMessage(err, fallback);
  return errors;
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1.5 flex items-start gap-1.5 text-sm font-semibold text-red-700">
      {/* Icône Lucide « circle-alert » */}
      <svg aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" /><line x1="12" x2="12" y1="8" y2="12" /><line x1="12" x2="12.01" y1="16" y2="16" /></svg>
      <span>{message}</span>
    </p>
  );
}

/** aria-describedby : texte d'aide éventuel + message d'erreur s'il y en a un. */
function describedBy(...ids: (string | false | undefined)[]): string | undefined {
  const list = ids.filter(Boolean).join(' ');
  return list || undefined;
}

export default function UserDashboard({ onClose, initialOrderId }: { onClose: () => void; initialOrderId?: string }) {
  const { user, logout, updateUser, updateOwnPassword } = useAuth();
  const { orders, refreshOrders, loading: ordersLoading } = useOrders();
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<'profile' | 'orders'>('orders');
  const [editingProfile, setEditingProfile] = useState(false);
  // Commande ouverte en détail (clic sur sa carte).
  const [openOrderId, setOpenOrderId] = useState<string | null>(null);
  const [livreurOrders, setLivreurOrders] = useState<Order[]>([]);
  const [livreurLoading, setLivreurLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  
  // Profile edit form state
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editCurrentPassword, setEditCurrentPassword] = useState('');
  const [editAvatar, setEditAvatar] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editGps, setEditGps] = useState<{ lat?: number | null; lng?: number | null }>({});
  const [showPassword, setShowPassword] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [profileErrors, setProfileErrors] = useState<ProfileErrors>({});
const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    refreshOrders();
  }, [refreshOrders]);

  // Livreur : ses livraisons viennent de GET /deliveries, qui ne renvoie jamais
  // le code de livraison (c'est le client qui le donne à la remise).
  const reloadLivreurOrders = () => apiGetLivreurOrders().then(setLivreurOrders).finally(() => setLivreurLoading(false));
  useEffect(() => {
    if (user?.role === 'livreur') reloadLivreurOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.role]);

  useEffect(() => {
    if (initialOrderId) setActiveTab('orders');
  }, [initialOrderId]);

  useEffect(() => {
    if (user) {
      setEditName(user.name);
      setEditPhone(user.phone);
      setEditEmail(user.email || user.pendingEmail || '');
      setEditAvatar(user.avatar);
      setEditAddress(user.address || '');
      setEditCity(user.city || '');
      setEditGps({ lat: user.gps_lat, lng: user.gps_lng });
    }
  }, [user, editingProfile]);

  useEffect(() => {
    setProfileErrors({});
  }, [editingProfile]);

  if (!user) return null;

  const myOrders = user.role === 'client'
    ? orders.filter(o => o.userId === user.id)
    : user.role === 'livreur'
    ? livreurOrders
    : [];
  const openOrder = myOrders.find(o => o.id === openOrderId);

  // Premier chargement seulement : une actualisation garde la liste affichée.
  const ordersAreLoading = myOrders.length === 0
    && (user.role === 'livreur' ? livreurLoading : user.role === 'client' && ordersLoading);

  const handleDeleteAccount = async () => {
    if (!window.confirm("Supprimer définitivement votre compte ? Votre profil et votre compte de connexion seront supprimés. Vos commandes passées seront dissociées de votre compte.")) return;
    setDeleting(true);
    try {
      await apiDeleteOwnAccount();
      showToast('Compte supprimé.');
      logout();
      onClose();
    } catch (e) {
      showToast(e instanceof Error ? e.message : "La suppression a échoué. Réessayez ou écrivez à contact@lumoo.ml.", 'error');
    } finally {
      setDeleting(false);
    }
  };

  const fmt = (p: number) => p.toLocaleString('fr-FR');
  const fmtDate = (d: string) => new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { showToast('Image trop lourde (max 2Mo)', 'error'); return; }

    setIsUploading(true);
    try {
      // L'API vérifie le vrai type du fichier, redimensionne l'image et renvoie son URL.
      const url = await apiUploadImage('avatar', file, file.name);
      setEditAvatar(url);
      await updateUser(user.id, { avatar: url });
      showToast('Photo de profil mise à jour ✅');
    } catch (err) {
      showToast(errorMessage(err, "La photo n'a pas pu être envoyée."), 'error');
    } finally {
      setIsUploading(false);
    }
  };

  /** Affiche les erreurs sous les champs et ramène le focus (et l'écran) sur le premier en erreur. */
  const showProfileErrors = (errors: ProfileErrors) => {
    setProfileErrors(errors);
    const first = PROFILE_FIELD_IDS.find(([field]) => errors[field]);
    if (!first) return;
    requestAnimationFrame(() => {
      const el = document.getElementById(first[1]);
      if (!el) return;
      el.scrollIntoView({ block: 'center' });
      el.focus({ preventScroll: true });
    });
  };

  const clearProfileError = (field: ProfileField) => {
    if (profileErrors[field] || profileErrors.form) setProfileErrors(({ [field]: _removed, form: _form, ...rest }) => rest);
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const localErrors: ProfileErrors = {};
    if (!editName.trim()) localErrors.name = 'Saisissez votre nom complet.';
    if (!user.phoneVerified && !isValidPhone(editPhone)) localErrors.phone = 'Numéro incomplet : vérifiez le pays et le nombre de chiffres.';
    if (editPassword && editPassword.length < 8) localErrors.password = 'Le mot de passe doit faire au moins 8 caractères.';
    // Compte créé par code WhatsApp : il définit son premier mot de passe sans « mot de passe actuel ».
    if (editPassword && user.hasPassword && !editCurrentPassword) localErrors.current_password = 'Saisissez votre mot de passe actuel pour le changer.';
    if (Object.keys(localErrors).length > 0) {
      showProfileErrors(localErrors);
      return;
    }
    setProfileErrors({});

    const typedEmail = editEmail.trim().toLowerCase();
    const newPendingEmail = !user.email && typedEmail && typedEmail !== user.pendingEmail ? typedEmail : '';

    setIsSaving(true);
    try {
      const result = await updateUser(user.id, {
        name: editName.trim(),
        // Un compte sans e-mail peut en ajouter un : il reste « en attente » jusqu'au clic sur le
        // lien de confirmation reçu à cette adresse (il ne se change plus ensuite).
        email: newPendingEmail || undefined,
        // Un numéro vérifié ne change que par un nouveau code (section « Changer de numéro »).
        phone: user.phoneVerified ? undefined : editPhone,
        avatar: editAvatar,
        address: editAddress.trim(),
        city: editCity,
        gps_lat: editGps.lat,
        gps_lng: editGps.lng,
      });
      if (!result) throw new Error('Les informations du profil n’ont pas pu être enregistrées.');

      if (editPassword) {
        try {
          await updateOwnPassword(editCurrentPassword, editPassword);
        } catch (error) {
          const errors = profileErrorsFrom(error, 'Le mot de passe n’a pas pu être modifié. Réessayez.');
          showProfileErrors({ ...errors, form: 'Profil enregistré, mais le mot de passe n’a pas été modifié' + (errors.form ? ' : ' + errors.form : '.') });
          return;
        }
      }
      showToast(newPendingEmail
        ? `Profil mis à jour. Ouvrez le lien envoyé à ${newPendingEmail} pour confirmer l'adresse.`
        : 'Profil mis à jour ✅');
      setEditingProfile(false);
      setEditPassword('');
      setEditCurrentPassword('');
    } catch (error) {
      showProfileErrors(profileErrorsFrom(error, 'Impossible de mettre à jour le profil. Réessayez.'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-gray-50 flex flex-col">
      {/* Header */}
      <div className="flex-shrink-0 bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <a 
            href="/"
            onClick={(e) => { e.preventDefault(); onClose(); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            className="flex items-center gap-3 hover:opacity-80 transition-opacity group"
          >
            <Logo size={200} />
            <div>
              <h1 className="text-lg font-extrabold text-gray-800 group-hover:text-green-600 transition-colors">Mon compte</h1>
              <p className="text-xs text-gray-400 capitalize">{user.role} Lumoo</p>
            </div>
          </a>
          <button onClick={onClose} aria-label="Fermer" className="relative after:absolute after:-inset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition-colors">
            <svg className="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="flex gap-6 -mb-px">
            <button onClick={() => { setActiveTab('orders'); setEditingProfile(false); }} className={`py-3 text-sm font-bold border-b-2 transition-all ${activeTab === 'orders' ? 'border-green-500 text-green-600' : 'border-transparent text-gray-400'}`}>
              {user.role === 'livreur' ? '📦 Mes Livraisons' : '🛍 Mes Commandes'}
            </button>
            <button onClick={() => setActiveTab('profile')} className={`py-3 text-sm font-bold border-b-2 transition-all ${activeTab === 'profile' ? 'border-green-500 text-green-600' : 'border-transparent text-gray-400'}`}>
              👤 Mon Profil
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6">
          {activeTab === 'profile' ? (
            <div className="space-y-6 animate-slide-up">
              {!editingProfile ? (
                <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm space-y-6">
                  <div className="flex items-center gap-6">
                    <div className="w-20 h-20 rounded-full border-4 border-gray-50 overflow-hidden bg-gray-100 flex items-center justify-center text-3xl shadow-md shrink-0 text-gray-400 font-bold">
                      {user.avatar.startsWith('http') ? (
                        <img src={user.avatar} alt="" className="w-full h-full object-cover" />
                      ) : (
                        user.avatar
                      )}
                    </div>
                    <div>
                      <h2 className="text-2xl font-black text-gray-800">{user.name}</h2>
                      {user.email ? <p className="mt-1 break-all text-sm font-medium text-gray-700">{user.email}</p> : null}
                      {!user.email && user.pendingEmail ? (
                        <p className="mt-1 break-all text-sm font-medium text-amber-800">{user.pendingEmail} · en attente de confirmation</p>
                      ) : null}
                      <p className="mt-1 text-sm font-medium text-gray-700">
                        {formatPhone(user.phone)}{user.phoneVerified ? <span className="ml-2 rounded-full bg-green-100 px-2 py-0.5 text-xs font-bold text-green-900">vérifié</span> : null}
                      </p>
                      <div className="mt-2 flex gap-2">
                        <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-900">{user.role === 'livreur' ? 'Livreur' : 'Client'}</span>
                        <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-bold text-gray-700">Inscrit le {new Date(user.createdAt).toLocaleDateString('fr-FR')}</span>
                      </div>
                    </div>
                  </div>

                  <AddressBookSection />

                  <OwnPhoneVerification />

                  <button
                    type="button"
                    onClick={() => setEditingProfile(true)}
                    className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-green-700 py-3 text-base font-bold text-white shadow-lg transition-colors hover:bg-green-800 focus:outline-none focus:ring-2 focus:ring-green-700 focus:ring-offset-2"
                  >
                    <svg aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m16.862 4.487 2.651 2.651M8 16l8.862-8.862a1.875 1.875 0 112.652 2.652L10.652 18.65a4 4 0 01-1.697 1.01L5 21l1.34-3.955A4 4 0 017.35 15.35z" />
                    </svg>
                    Modifier mes informations
                  </button>
                </div>
              ) : (
                <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm space-y-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-xl font-black text-gray-900">Modifier mon profil</h2>
                      <p className="mt-1 text-sm text-gray-700">Mettez à jour vos coordonnées et votre adresse de livraison.</p>
                    </div>
                    <button type="button" onClick={() => setEditingProfile(false)} className="min-h-11 rounded-lg px-3 text-sm font-bold text-gray-700 transition-colors hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-gray-500">Annuler</button>
                  </div>
                  
                  <form onSubmit={handleUpdateProfile} noValidate className="space-y-4">
                    <div>
                      <label className="mb-2 ml-1 block text-sm font-bold text-gray-800">Photo de profil</label>
                      <div className="flex items-center gap-4">
                        <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-gray-100 flex items-center justify-center bg-gray-50 text-2xl shrink-0 text-gray-300 font-bold">
                          {isUploading ? (
                            <div className="animate-spin w-6 h-6 border-2 border-green-500 border-t-transparent rounded-full" />
                          ) : editAvatar.startsWith('http') ? (
                            <img src={editAvatar} alt="" className="w-full h-full object-cover" />
                          ) : (
                            editAvatar
                          )}
                        </div>
                        <input type="file" ref={fileInputRef} onChange={handleAvatarUpload} accept="image/*" className="hidden" />
                        <button 
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="min-h-11 rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-bold text-gray-800 shadow-sm transition-colors hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-green-700"
                        >
                          {editAvatar.startsWith('http') ? 'Changer la photo' : 'Ajouter une photo'}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="profile-name" className="mb-1 block text-sm font-semibold text-gray-800">Nom complet</label>
                      <input 
                        id="profile-name"
                        type="text" 
                        value={editName} 
                        onChange={e => { setEditName(e.target.value); clearProfileError('name'); }}
                        maxLength={120}
                        autoComplete="name"
                        aria-invalid={profileErrors.name ? true : undefined}
                        aria-describedby={describedBy(profileErrors.name && 'profile-name-error')}
                        className={`min-h-11 w-full rounded-xl border ${profileErrors.name ? 'border-red-600' : 'border-gray-300'} bg-gray-50 px-4 py-3 text-base text-gray-900 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-100`}
                        required
                      />
                      <FieldError id="profile-name-error" message={profileErrors.name} />
                    </div>
                    <div>
                      {user.email ? (
                        <>
                          <label htmlFor="profile-email" className="mb-1 block text-sm font-semibold text-gray-800">Adresse e-mail (non modifiable)</label>
                          <input
                            id="profile-email"
                            type="email"
                            value={user.email}
                            readOnly
                            autoComplete="email"
                            aria-invalid={profileErrors.email ? true : undefined}
                            aria-describedby={describedBy(profileErrors.email && 'profile-email-error')}
                            className="min-h-11 w-full rounded-xl border border-gray-300 bg-gray-100 px-4 py-3 text-base text-gray-700"
                          />
                          <FieldError id="profile-email-error" message={profileErrors.email} />
                        </>
                      ) : (
                        <>
                          <label htmlFor="profile-email" className="mb-1 block text-sm font-semibold text-gray-800">Adresse e-mail (facultatif)</label>
                          <input
                            id="profile-email"
                            type="email"
                            value={editEmail}
                            onChange={e => { setEditEmail(e.target.value); clearProfileError('email'); }}
                            autoComplete="email"
                            maxLength={254}
                            aria-invalid={profileErrors.email ? true : undefined}
                            aria-describedby={describedBy(profileErrors.email && 'profile-email-error', 'profile-email-help')}
                            className={`min-h-11 w-full rounded-xl border ${profileErrors.email ? 'border-red-600' : 'border-gray-300'} bg-gray-50 px-4 py-3 text-base text-gray-900 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-100`}
                          />
                          <FieldError id="profile-email-error" message={profileErrors.email} />
                          <p id="profile-email-help" className="mt-1 text-sm text-gray-600">
                            {user.pendingEmail
                              ? `En attente de confirmation : ouvrez le lien envoyé à ${user.pendingEmail} (valable 60 minutes). Pour une autre adresse, modifiez-la puis enregistrez.`
                              : 'Utile pour vous connecter par e-mail et recevoir un lien si vous oubliez votre mot de passe. Un lien de confirmation vous sera envoyé.'}
                          </p>
                        </>
                      )}
                    </div>
                    <div>
                      <label htmlFor="profile-phone" className="mb-1 block text-sm font-semibold text-gray-800">Téléphone</label>
                      {user.phoneVerified ? (
                        <>
                          <input
                            id="profile-phone"
                            type="tel"
                            value={user.phone}
                            readOnly
                            aria-invalid={profileErrors.phone ? true : undefined}
                            aria-describedby={describedBy(profileErrors.phone && 'profile-phone-error', 'profile-phone-help')}
                            className="min-h-11 w-full rounded-xl border border-gray-300 bg-gray-100 px-4 py-3 text-base text-gray-700"
                          />
                          <FieldError id="profile-phone-error" message={profileErrors.phone} />
                          <p id="profile-phone-help" className="mt-1 text-sm text-gray-600">Numéro vérifié : pour en changer, utilisez « Changer de numéro » sur votre profil.</p>
                        </>
                      ) : (
                        <>
                          <PhoneInput
                            id="profile-phone"
                            value={editPhone}
                            onChange={(value) => { setEditPhone(value); clearProfileError('phone'); }}
                            required
                            invalid={!!profileErrors.phone}
                            describedBy={describedBy(profileErrors.phone && 'profile-phone-error')}
                          />
                          <FieldError id="profile-phone-error" message={profileErrors.phone} />
                        </>
                      )}
                    </div>

                    <div>
                      <label htmlFor="profile-address" className="mb-1 block text-sm font-semibold text-gray-800">Adresse de livraison par défaut</label>
                      <p className="mb-1.5 text-sm text-gray-600">Les autres adresses se gèrent dans « Mes adresses de livraison ».</p>
                      <textarea
                        id="profile-address"
                        value={editAddress}
                        onChange={e => { setEditAddress(e.target.value); clearProfileError('address'); }}
                        autoComplete="street-address"
                        maxLength={500}
                        minLength={5}
                        rows={2}
                        placeholder="Ex: Badalabougou, près de la pharmacie..."
                        aria-invalid={profileErrors.address ? true : undefined}
                        aria-describedby={describedBy(profileErrors.address && 'profile-address-error')}
                        className={`w-full resize-y rounded-xl border ${profileErrors.address ? 'border-red-600' : 'border-gray-300'} bg-gray-50 px-4 py-3 text-base text-gray-900 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-100`}
                      />
                      <FieldError id="profile-address-error" message={profileErrors.address} />
                    </div>
                    <div>
                      <label htmlFor="profile-city" className="mb-1 block text-sm font-semibold text-gray-800">Ville</label>
                      <select
                        id="profile-city"
                        value={editCity}
                        onChange={e => { setEditCity(e.target.value); clearProfileError('city'); }}
                        aria-invalid={profileErrors.city ? true : undefined}
                        aria-describedby={describedBy(profileErrors.city && 'profile-city-error')}
                        className={`min-h-11 w-full rounded-xl border ${profileErrors.city ? 'border-red-600' : 'border-gray-300'} bg-gray-50 px-4 py-3 text-base text-gray-900 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-100`}
                      >
                        <option value="">Sélectionner une ville</option>
                        {['Bamako', 'Kati'].map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                      <FieldError id="profile-city-error" message={profileErrors.city} />
                    </div>

                    <section className="space-y-3 rounded-2xl border border-green-100 bg-green-50/60 p-4" aria-labelledby="profile-gps-title">
                      <div>
                        <h3 id="profile-gps-title" tabIndex={-1} className="text-base font-bold text-gray-900 focus:outline-none">Localisation GPS (facultatif)</h3>
                        <p className="mt-1 text-sm leading-6 text-gray-700">
                          Partagez votre position pour aider le livreur à trouver votre adresse. Votre navigateur vous demandera l’autorisation ; la position ne sera enregistrée qu’après avoir sauvegardé le profil.
                        </p>
                      </div>
                      <LocationPicker
                        currentLat={editGps.lat ?? undefined}
                        currentLng={editGps.lng ?? undefined}
                        onLocationSelect={(lat, lng) => { setEditGps({ lat, lng }); clearProfileError('gps'); }}
                      />
                      <FieldError id="profile-gps-error" message={profileErrors.gps} />
                      {editGps.lat != null && editGps.lng != null && (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-medium text-gray-800">
                            Position sélectionnée : {editGps.lat.toFixed(5)}, {editGps.lng.toFixed(5)}
                          </p>
                          <button
                            type="button"
                            onClick={() => setEditGps({ lat: null, lng: null })}
                            className="min-h-11 rounded-lg px-3 text-sm font-bold text-red-800 transition-colors hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-700"
                          >
                            Retirer la position
                          </button>
                        </div>
                      )}
                    </section>

                    <div className="pt-2">
                      <label htmlFor="profile-password" className="mb-1 block text-sm font-semibold text-gray-800">{user.hasPassword ? 'Nouveau mot de passe (facultatif)' : 'Définir un mot de passe (facultatif)'}</label>
                      <div className="relative">
                        <input 
                          id="profile-password"
                          type={showPassword ? "text" : "password"} 
                          value={editPassword} 
                          onChange={e => { setEditPassword(e.target.value); clearProfileError('password'); }}
                          placeholder={user.hasPassword ? "Laisser vide pour garder l'actuel" : '8 caractères, lettres et chiffres'}
                          autoComplete="new-password"
                          minLength={8}
                          maxLength={128}
                          aria-invalid={profileErrors.password ? true : undefined}
                          aria-describedby={describedBy(profileErrors.password && 'profile-password-error')}
                          className={`min-h-11 w-full rounded-xl border ${profileErrors.password ? 'border-red-600' : 'border-gray-300'} bg-gray-50 px-4 py-3 pr-12 text-base text-gray-900 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-100`}
                        />
                        <button 
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                          className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-gray-600 transition-colors hover:text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-700"
                        >
                          {showPassword ? (
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.005 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.076m1.406-1.406A10.05 10.005 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21m-4.225-4.225L3 3" /></svg>
                          ) : (
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                          )}
                        </button>
                      </div>
                      <FieldError id="profile-password-error" message={profileErrors.password} />
                    </div>

                    {editPassword && user.hasPassword && (
                      <div>
                        <label htmlFor="profile-current-password" className="mb-1 block text-sm font-semibold text-gray-800">Mot de passe actuel</label>
                        <input
                          id="profile-current-password"
                          type={showPassword ? "text" : "password"}
                          value={editCurrentPassword}
                          onChange={e => { setEditCurrentPassword(e.target.value); clearProfileError('current_password'); }}
                          autoComplete="current-password"
                          required
                          aria-invalid={profileErrors.current_password ? true : undefined}
                          aria-describedby={describedBy(profileErrors.current_password && 'profile-current-password-error')}
                          className={`min-h-11 w-full rounded-xl border ${profileErrors.current_password ? 'border-red-600' : 'border-gray-300'} bg-gray-50 px-4 py-3 text-base text-gray-900 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-100`}
                        />
                        <FieldError id="profile-current-password-error" message={profileErrors.current_password} />
                      </div>
                    )}
                    
                    {profileErrors.form && (
                      <div id="profile-form-error" role="alert" tabIndex={-1} className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800 focus:outline-none">
                        <svg aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" /><line x1="12" x2="12" y1="8" y2="12" /><line x1="12" x2="12.01" y1="16" y2="16" /></svg>
                        <span>{profileErrors.form}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isSaving}
                      className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-green-700 py-4 text-base font-bold text-white shadow-lg transition-colors hover:bg-green-800 focus:outline-none focus:ring-2 focus:ring-green-700 focus:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
                    >
                      {isSaving ? 'Enregistrement…' : 'Enregistrer les modifications'}
                    </button>
                  </form>
                </div>
              )}

              <button 
                onClick={() => { logout(); onClose(); }}
                className="w-full py-4 bg-red-50 text-red-600 font-bold rounded-2xl hover:bg-red-100 transition-all flex items-center justify-center gap-2"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
                Déconnexion
              </button>

              {/* Compte livreur : l'API refuse la suppression (dossier d'identité conservé par Lumoo). */}
              {user.role === 'livreur' && (
                <p className="text-center text-sm text-gray-600">
                  Pour supprimer un compte livreur, contactez Lumoo :{' '}
                  <a href="mailto:contact@lumoo.ml" className="font-semibold text-green-700 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 rounded">contact@lumoo.ml</a>
                </p>
              )}
              {user.role === 'client' && (
                <button
                  onClick={handleDeleteAccount}
                  disabled={deleting}
                  className="w-full py-3 text-gray-600 text-sm font-semibold hover:text-red-600 transition-colors disabled:opacity-50 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                >
                  {deleting ? 'Suppression…' : 'Supprimer mon compte'}
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4 animate-slide-up">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-gray-800">
                  {user.role === 'livreur' ? '📦 Livraisons assignées' : '🛍 Historique de commandes'}
                </h2>
                <span className="bg-gray-200 text-gray-600 text-xs font-bold px-2 py-1 rounded-lg">{myOrders.length}</span>
              </div>

              {ordersAreLoading && (
                <SkeletonGroup label="Chargement des commandes…" className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {repeat(4, (i) => <OrderCardSkeleton key={i} />)}
                </SkeletonGroup>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {myOrders.map(order => (
                  <div key={order.id} className="relative bg-white rounded-3xl p-5 border border-gray-100 shadow-sm space-y-4 transition-colors duration-200 hover:border-green-400 has-[.order-open:focus-visible]:ring-2 has-[.order-open:focus-visible]:ring-green-600">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="-my-2 -ml-1 flex items-center">
                          <p className="text-xs font-mono font-bold text-gray-600">{order.id}</p>
                          <span className="relative z-10"><CopyButton value={order.id} label="numéro de commande" size={16} /></span>
                        </div>
                        <p className="text-[10px] text-gray-400">{fmtDate(order.createdAt)}</p>
                      </div>
                      <span className={`px-3 py-1 rounded-full text-[10px] font-extrabold uppercase ${statusLabels[order.status].bg} ${statusLabels[order.status].color}`}>
                        {statusLabels[order.status].label}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <p className="text-sm font-bold text-gray-800">{order.customerName}</p>
                      {/* Livraison terminée : l'API ne renvoie plus l'adresse au livreur. */}
                      <p className="text-xs text-gray-500 italic">{[order.address, order.deliveryDistrict, order.city].filter(Boolean).join(', ')}</p>
                      {order.deliverySlot?.label ? <p className="text-sm font-semibold text-gray-800">Livraison prévue : {order.deliverySlot.label}</p> : null}
                      {orderDeliveryFeeText(order) ? (
                        <p className="text-sm text-gray-700">Frais de livraison : <span className="font-semibold">{orderDeliveryFeeText(order)}</span></p>
                      ) : null}
                    </div>

                    {/* Commande à payer en ligne, pas encore payée : le client peut (re)payer d'ici. */}
                    {user.role === 'client' && order.payOnline && !order.paidAt && order.status !== 'annulee' && (
                      <div className="relative z-10"><OnlinePaymentBox order={order} onPaid={() => refreshOrders()} /></div>
                    )}

                    {user.role !== 'livreur' && order.deliveryCode && (
                      <div className="rounded-2xl bg-green-50 px-3 py-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-green-700">Code de retrait</span>
                          <span className="-my-2 flex items-center">
                            <span className="font-mono text-base font-black tracking-widest text-green-800">{order.deliveryCode}</span>
                            <span className="relative z-10"><CopyButton value={order.deliveryCode} label="code de livraison" size={16} className="text-green-800 hover:bg-green-100" /></span>
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-amber-700">⚠️ À communiquer au livreur uniquement à la réception du colis.</p>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-3 border-t border-gray-50">
                      <div className="flex items-center gap-2">
                        {paymentLogos[order.paymentMethod as keyof typeof paymentLogos]}
                        <span className="text-lg font-black text-green-600">{fmt(order.amountDue ?? order.totalPrice)} F</span>
                        {order.paidAt ? <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-bold text-green-800">Payé</span> : null}
                      </div>
                      
                      {/* Toute la carte ouvre les détails : la zone cliquable du bouton la recouvre (after:inset-0).
                          « Valider » vient après, sans z-index : sa fenêtre reste au-dessus des autres cartes. */}
                      <div className="flex flex-row-reverse items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setOpenOrderId(order.id)}
                          aria-haspopup="dialog"
                          aria-label={`Voir les détails de la commande ${order.id}`}
                          className="order-open inline-flex min-h-11 cursor-pointer items-center gap-1 text-sm font-bold text-green-700 focus:outline-none after:absolute after:inset-0 after:rounded-3xl after:content-['']"
                        >
                          Détails <ChevronRight aria-hidden="true" className="h-4 w-4" />
                        </button>
                        {user.role === 'livreur' && order.status === 'en_livraison' && (
                          <div className="relative">
                            <DeliveryValidationModal
                              order={order}
                              onValidate={(receivedBy: string) => {
                                reloadLivreurOrders();
                                showToast(`Commande livrée à ${receivedBy} ! 🎉`);
                              }}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {!ordersAreLoading && myOrders.length === 0 && (
                <div className="text-center py-20 bg-white rounded-3xl border border-dashed border-gray-200">
                  <span className="text-5xl block mb-3">📭</span>
                  <p className="text-gray-400 font-medium">Aucune commande trouvée</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {openOrder && (
        <OrderDetailsModal
          order={openOrder}
          isCourier={user.role === 'livreur'}
          onClose={() => setOpenOrderId(null)}
          onPaid={() => refreshOrders()}
        />
      )}
    </div>
  );
}

function DeliveryValidationModal({ order, onValidate }: { order: any; onValidate: (name: string) => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const [code, setCode] = useState('');
  const [receivedBy, setReceivedBy] = useState('');
  const [error, setError] = useState('');
  const handleValidate = async () => {
    if (code.length < 4) {
      setError('Saisissez le code à 4 chiffres du client.');
      return;
    }
    if (!receivedBy.trim()) {
      setError('Veuillez saisir le nom de la personne qui reçoit le colis.');
      return;
    }

    // Validation côté serveur : l'API vérifie le code (5 essais maximum),
    // jamais comparé ici (l'espace livreur ne reçoit pas le code).
    try {
      const result = await apiConfirmDelivery(order.id, code, receivedBy);
      if (!result.ok) {
        setError(result.message);
        return;
      }
    } catch (err) {
      setError(errorMessage(err, 'La livraison n’a pas pu être validée. Réessayez.'));
      return;
    }

    onValidate(receivedBy);
    setIsOpen(false);
  };

  return (
    <>
      <button 
        onClick={() => setIsOpen(true)}
        className="px-4 py-2 bg-green-700 text-white text-xs font-bold rounded-xl shadow-lg shadow-green-200 hover:bg-green-600 transition-all"
      >
        ✅ Valider Livraison
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-sm p-6 shadow-2xl animate-slide-up space-y-4">
            <div className="text-center">
              <span className="text-4xl">🔐</span>
              <h3 className="text-lg font-black text-gray-800 mt-2">Validation de livraison</h3>
              <p className="text-xs text-gray-400 mt-1">Demandez au client le code de sécurité affiché dans son suivi de commande.</p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1 ml-1">Code de livraison (4 chiffres)</label>
                <input 
                  type="text" 
                  maxLength={4}
                  value={code}
                  onChange={e => setCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="Ex: 1234"
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-center text-2xl font-black tracking-[1em] focus:ring-2 focus:ring-green-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1 ml-1">Nom du réceptionnaire</label>
                <input 
                  type="text" 
                  value={receivedBy}
                  onChange={e => setReceivedBy(e.target.value)}
                  placeholder="Ex: Mme Diallo"
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold focus:ring-2 focus:ring-green-500 outline-none"
                />
              </div>

              {error && (
                <div className="p-3 bg-red-50 border border-red-100 rounded-xl text-[10px] text-red-600 font-bold leading-tight">
                  ⚠️ {error}
                </div>
              )}
            </div>

            <div className="flex gap-3 pt-2">
              <button 
                onClick={() => { setIsOpen(false); setError(''); }}
                className="flex-1 py-3 bg-gray-100 text-gray-700 font-bold rounded-xl text-sm"
              >
                Annuler
              </button>
              <button 
                onClick={handleValidate}
                disabled={code.length < 4 || !receivedBy.trim()}
                className="flex-1 py-3 bg-green-600 text-white font-bold rounded-xl text-sm shadow-lg shadow-green-200 disabled:opacity-50"
              >
                Confirmer
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
