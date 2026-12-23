import { useState, useEffect, useRef, type ReactNode } from 'react';
import {
  ArrowLeft, BadgeCheck, CalendarDays, CheckCircle2, ChevronRight, CircleAlert, CircleCheckBig, Clock, Eye, EyeOff, KeyRound,
  LocateFixed, LogOut, Mail, MapPin, Package, PackageOpen, Pencil, Phone, ShieldAlert, ShoppingBag, Trash2,
  Truck, UserRound, XCircle, type LucideIcon,
} from 'lucide-react';
import { useAuth, useOrders, orderDeliveryFeeText, apiGetLivreurOrders, apiConfirmDelivery, apiDeleteOwnAccount, apiUploadImage, errorMessage, formatPhone, ApiError, isValidPhone } from '@lumoo/core';
import type { Order, OrderStatus } from '@lumoo/core';
import { useToast } from '../context/ToastContext';
import { useModalDialog } from '../hooks/useModalDialog';
import Logo from './Logo';
import { OrangeMoneyLogo, MoovMoneyLogo, WaveLogo, CashLogo, OnlinePayLogo } from './PaymentLogos';
import OnlinePaymentBox from './OnlinePaymentBox';
import OrderDetailsModal from './OrderDetailsModal';
import PhoneInput from './PhoneInput';
import OwnPhoneVerification from './OwnPhoneVerification';
import LocationPicker from './LocationPicker';
import AddressBookSection from './AddressBookSection';
import { SkeletonGroup, OrderCardSkeleton, repeat } from './Skeleton';
import CopyButton from './CopyButton';

/** Statut d'une commande : libellé, icône (jamais la couleur seule) et teinte lisible (≥ 4.5:1). */
const statusLabels: Record<OrderStatus, { label: string; tone: string; icon: LucideIcon }> = {
  en_attente: { label: 'En attente', tone: 'bg-amber-100 text-amber-900', icon: Clock },
  confirmee: { label: 'Confirmée', tone: 'bg-primary-soft text-primary', icon: CheckCircle2 },
  en_preparation: { label: 'En préparation', tone: 'bg-violet-100 text-violet-900', icon: Package },
  en_livraison: { label: 'En livraison', tone: 'bg-orange-100 text-orange-900', icon: Truck },
  livree: { label: 'Livrée', tone: 'bg-green-100 text-green-900', icon: CircleCheckBig },
  annulee: { label: 'Annulée', tone: 'bg-red-50 text-red-800', icon: XCircle },
};

const paymentLogos = {
  orange_money: <OrangeMoneyLogo className="w-5 h-5" />,
  moov_money: <MoovMoneyLogo className="w-5 h-5" />,
  wave: <WaveLogo className="w-5 h-5" />,
  livraison: <CashLogo className="w-5 h-5" />,
  ngpay: <OnlinePayLogo className="w-5 h-5" />,
};

const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2';
const card = 'rounded-[24px] border border-line bg-white p-5 shadow-soft sm:p-6';
const fieldBase = 'w-full rounded-[12px] border bg-white px-4 py-3 text-base text-ink outline-none transition-colors duration-200 placeholder:text-ink-soft/80 focus:border-primary focus:ring-4 focus:ring-primary/10';
const fieldClass = (invalid?: string) => `${fieldBase} min-h-12 ${invalid ? 'border-error' : 'border-line'}`;
const readOnlyField = 'min-h-12 w-full rounded-[12px] border border-line bg-cream px-4 py-3 text-base text-ink-soft';
const labelClass = 'mb-1.5 block text-sm font-bold text-ink';
const helpClass = 'mt-1.5 text-sm leading-6 text-ink-soft';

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
    <p id={id} className="mt-1.5 flex items-start gap-1.5 text-sm font-semibold text-error">
      <CircleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </p>
  );
}

/** aria-describedby : texte d'aide éventuel + message d'erreur s'il y en a un. */
function describedBy(...ids: (string | false | undefined)[]): string | undefined {
  const list = ids.filter(Boolean).join(' ');
  return list || undefined;
}

/** Photo, sinon emoji choisi, sinon les initiales du nom (jamais un rond vide). */
function Avatar({ value, size, uploading, name }: { value: string; size: 'md' | 'lg'; uploading?: boolean; name?: string }) {
  const initials = (name ?? '').trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase() ?? '').join('');
  const box = size === 'lg' ? 'h-20 w-20 text-3xl sm:h-24 sm:w-24' : 'h-16 w-16 text-2xl';
  return (
    <div className={`${box} flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-white font-bold text-primary ring-4 ring-white/40 shadow-lift`}>
      {uploading ? (
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent motion-reduce:animate-none" aria-label="Envoi de la photo…" />
      ) : value.startsWith('http') ? (
        <img src={value} alt="" className="h-full w-full object-cover" />
      ) : value.trim() ? (
        value
      ) : initials ? (
        <span aria-hidden="true" className="font-black">{initials}</span>
      ) : (
        <UserRound aria-hidden="true" className="h-1/2 w-1/2" />
      )}
    </div>
  );
}

/** Une ligne « icône + libellé + valeur » de la fiche profil. */
function InfoRow({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
        <Icon aria-hidden="true" className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <dt className="text-sm font-semibold text-ink-soft">{label}</dt>
        <dd className="mt-0.5 break-words text-base font-semibold text-ink">{children}</dd>
      </div>
    </div>
  );
}

function SectionTitle({ id, icon: Icon, title, subtitle }: { id: string; icon: LucideIcon; title: string; subtitle?: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary">
        <Icon aria-hidden="true" className="h-6 w-6" />
      </span>
      <div>
        <h2 id={id} tabIndex={-1} className="text-lg font-black text-ink focus:outline-none">{title}</h2>
        {subtitle ? <p className="mt-0.5 text-sm leading-6 text-ink-soft">{subtitle}</p> : null}
      </div>
    </div>
  );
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
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  // À l'ouverture, le focus va sur le titre (lu par les lecteurs d'écran), pas sur le bouton retour.
  const dialogRef = useModalDialog<HTMLDivElement>(true, onClose, titleRef);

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

  const isLivreur = user.role === 'livreur';
  const myOrders = user.role === 'client'
    ? orders.filter(o => o.userId === user.id)
    : isLivreur
    ? livreurOrders
    : [];
  const openOrder = myOrders.find(o => o.id === openOrderId);

  // Premier chargement seulement : une actualisation garde la liste affichée.
  const ordersAreLoading = myOrders.length === 0
    && (isLivreur ? livreurLoading : user.role === 'client' && ordersLoading);

  const inProgressCount = myOrders.filter(o => o.status !== 'livree' && o.status !== 'annulee').length;
  const deliveredCount = myOrders.filter(o => o.status === 'livree').length;

  const handleDeleteAccount = async () => {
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
      showToast('Photo de profil mise à jour');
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
        : 'Profil mis à jour');
      setEditingProfile(false);
      setEditPassword('');
      setEditCurrentPassword('');
    } catch (error) {
      showProfileErrors(profileErrorsFrom(error, 'Impossible de mettre à jour le profil. Réessayez.'));
    } finally {
      setIsSaving(false);
    }
  };

  const tabs = [
    { id: 'orders' as const, label: isLivreur ? 'Mes livraisons' : 'Mes commandes', icon: isLivreur ? Truck : ShoppingBag },
    { id: 'profile' as const, label: 'Mon profil', icon: UserRound },
  ];
  const selectTab = (id: 'orders' | 'profile') => {
    setActiveTab(id);
    if (id === 'orders') setEditingProfile(false);
  };
  // Onglets au clavier : flèches gauche/droite, Début/Fin ; le focus suit l'onglet choisi.
  const onTabKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const next = activeTab === 'orders' ? 'profile' : 'orders';
    const target = e.key === 'Home' ? 'orders' : e.key === 'End' ? 'profile' : next;
    selectTab(target);
    requestAnimationFrame(() => document.getElementById(`account-tab-${target}`)?.focus());
  };

  const stats = isLivreur
    ? [{ label: 'Livraisons', value: myOrders.length }, { label: 'À livrer', value: inProgressCount }, { label: 'Livrées', value: deliveredCount }]
    : [{ label: 'Commandes', value: myOrders.length }, { label: 'En cours', value: inProgressCount }, { label: 'Livrées', value: deliveredCount }];

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-title"
      tabIndex={-1}
      className="fixed inset-0 z-50 flex flex-col bg-cream focus:outline-none"
    >
      {/* En-tête */}
      <header className="flex-shrink-0 border-b border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className={`inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-full px-2 text-sm font-bold text-ink transition-colors duration-200 hover:bg-primary-soft active:scale-95 sm:px-4 ${focusRing}`}
          >
            <ArrowLeft aria-hidden="true" className="h-5 w-5" />
            <span className="sr-only sm:not-sr-only">Retour à la boutique</span>
          </button>
          <h1 id="account-title" ref={titleRef} tabIndex={-1} className="flex-1 outline-none focus:outline-none focus-visible:outline-none text-center text-lg font-black text-ink sm:text-xl">Mon compte</h1>
          <a
            href="/"
            onClick={(e) => { e.preventDefault(); onClose(); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            aria-label="Lumoo, accueil de la boutique"
            className={`flex min-h-11 items-center rounded-xl transition-opacity duration-200 hover:opacity-80 ${focusRing}`}
          >
            <Logo size={96} height={36} />
          </a>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-5xl space-y-5 px-4 py-5 sm:px-6 sm:py-8">
          {/* Carte d'identité */}
          <section aria-label="Votre compte" className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-primary via-[#1d6332] to-emerald-700 p-5 text-white shadow-lift sm:p-7">
            <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
            <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-4">
                <Avatar value={user.avatar} size="lg" name={user.name} />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white/85">Bonjour,</p>
                  <p className="truncate text-2xl font-black leading-tight sm:text-3xl">{user.name}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-bold">
                      {isLivreur ? <Truck aria-hidden="true" className="h-3.5 w-3.5" /> : <UserRound aria-hidden="true" className="h-3.5 w-3.5" />}
                      {isLivreur ? 'Livreur' : 'Client'}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-bold">
                      <CalendarDays aria-hidden="true" className="h-3.5 w-3.5" />
                      Membre depuis le {new Date(user.createdAt).toLocaleDateString('fr-FR')}
                    </span>
                  </div>
                </div>
              </div>
              <dl className="grid shrink-0 grid-cols-3 gap-2 sm:w-80">
                {stats.map(s => (
                  <div key={s.label} className="flex flex-col-reverse rounded-2xl bg-white/10 px-3 py-3 text-center ring-1 ring-white/15">
                    <dt className="text-xs font-semibold text-white/85">{s.label}</dt>
                    <dd className="text-2xl font-black tabular-nums">{s.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>

          {/* Onglets */}
          <div role="tablist" aria-label="Sections du compte" onKeyDown={onTabKey} className="grid grid-cols-2 gap-1 rounded-full border border-line bg-white p-1 shadow-soft sm:inline-grid">
            {tabs.map(t => {
              const selected = activeTab === t.id;
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  id={`account-tab-${t.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`account-panel-${t.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => selectTab(t.id)}
                  className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm font-bold sm:gap-2 sm:px-5 transition-colors duration-200 ${focusRing} ${selected ? 'bg-primary text-white shadow-md shadow-primary/20' : 'text-ink-soft hover:bg-primary-soft hover:text-primary'}`}
                >
                  <Icon aria-hidden="true" className="h-5 w-5" />
                  {t.label}
                </button>
              );
            })}
          </div>

          {activeTab === 'profile' ? (
            <div id="account-panel-profile" role="tabpanel" aria-labelledby="account-tab-profile" className="grid gap-5 lg:grid-cols-5 animate-slide-up motion-reduce:animate-none">
              <div className="min-w-0 space-y-5 lg:col-span-3">
                {!editingProfile ? (
                  <section aria-labelledby="profile-info-title" className={card}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <SectionTitle id="profile-info-title" icon={UserRound} title="Mes informations" subtitle="Utilisées pour vos commandes et la livraison." />
                      <button
                        type="button"
                        onClick={() => setEditingProfile(true)}
                        className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-bold text-primary transition-colors duration-200 hover:bg-primary-soft active:scale-95 ${focusRing}`}
                      >
                        <Pencil aria-hidden="true" className="h-4 w-4" />
                        Modifier
                      </button>
                    </div>
                    <dl className="mt-4 divide-y divide-line">
                      <InfoRow icon={UserRound} label="Nom complet">{user.name}</InfoRow>
                      <InfoRow icon={Mail} label="Adresse e-mail">
                        {user.email ? user.email : user.pendingEmail ? (
                          <>
                            {user.pendingEmail}{' '}
                            <span className="ml-1 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">en attente de confirmation</span>
                          </>
                        ) : <span className="font-medium text-ink-soft">Non renseignée</span>}
                      </InfoRow>
                      <InfoRow icon={Phone} label="Téléphone">
                        {formatPhone(user.phone)}
                        {user.phoneVerified ? (
                          <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs font-bold text-green-900">
                            <BadgeCheck aria-hidden="true" className="h-3.5 w-3.5" /> vérifié
                          </span>
                        ) : null}
                      </InfoRow>
                      <InfoRow icon={MapPin} label="Adresse de livraison par défaut">
                        {user.address ? [user.address, user.city].filter(Boolean).join(', ') : <span className="font-medium text-ink-soft">Non renseignée</span>}
                      </InfoRow>
                      <InfoRow icon={LocateFixed} label="Position GPS">
                        {user.gps_lat != null && user.gps_lng != null ? 'Enregistrée' : <span className="font-medium text-ink-soft">Non partagée</span>}
                      </InfoRow>
                      <InfoRow icon={KeyRound} label="Mot de passe">
                        {user.hasPassword ? 'Défini' : <span className="font-medium text-ink-soft">Pas encore défini (connexion par code WhatsApp)</span>}
                      </InfoRow>
                    </dl>
                  </section>
                ) : (
                  <section aria-labelledby="profile-edit-title" className={card}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <SectionTitle id="profile-edit-title" icon={Pencil} title="Modifier mon profil" subtitle="Mettez à jour vos coordonnées et votre adresse de livraison." />
                      <button type="button" onClick={() => setEditingProfile(false)} className={`min-h-11 cursor-pointer rounded-full px-4 text-sm font-bold text-ink transition-colors duration-200 hover:bg-cream ${focusRing}`}>Annuler</button>
                    </div>

                    <form onSubmit={handleUpdateProfile} noValidate className="mt-5 space-y-5">
                      <div>
                        <span className={labelClass}>Photo de profil</span>
                        <div className="flex items-center gap-4 rounded-2xl bg-cream p-3">
                          <Avatar value={editAvatar} size="md" uploading={isUploading} name={editName} />
                          <input type="file" ref={fileInputRef} onChange={handleAvatarUpload} accept="image/*" className="hidden" aria-label="Choisir une photo de profil" />
                          <div>
                            <button
                              type="button"
                              onClick={() => fileInputRef.current?.click()}
                              disabled={isUploading}
                              className={`min-h-11 cursor-pointer rounded-full border border-line bg-white px-4 text-sm font-bold text-ink shadow-sm transition-colors duration-200 hover:bg-primary-soft disabled:cursor-wait disabled:opacity-60 ${focusRing}`}
                            >
                              {editAvatar.startsWith('http') ? 'Changer la photo' : 'Ajouter une photo'}
                            </button>
                            <p className="mt-1 text-sm text-ink-soft">2 Mo maximum.</p>
                          </div>
                        </div>
                      </div>

                      <div>
                        <label htmlFor="profile-name" className={labelClass}>Nom complet</label>
                        <input
                          id="profile-name"
                          type="text"
                          value={editName}
                          onChange={e => { setEditName(e.target.value); clearProfileError('name'); }}
                          maxLength={120}
                          autoComplete="name"
                          aria-invalid={profileErrors.name ? true : undefined}
                          aria-describedby={describedBy(profileErrors.name && 'profile-name-error')}
                          className={fieldClass(profileErrors.name)}
                          required
                        />
                        <FieldError id="profile-name-error" message={profileErrors.name} />
                      </div>

                      <div>
                        {user.email ? (
                          <>
                            <label htmlFor="profile-email" className={labelClass}>Adresse e-mail (non modifiable)</label>
                            <input
                              id="profile-email"
                              type="email"
                              value={user.email}
                              readOnly
                              autoComplete="email"
                              aria-invalid={profileErrors.email ? true : undefined}
                              aria-describedby={describedBy(profileErrors.email && 'profile-email-error')}
                              className={readOnlyField}
                            />
                            <FieldError id="profile-email-error" message={profileErrors.email} />
                          </>
                        ) : (
                          <>
                            <label htmlFor="profile-email" className={labelClass}>Adresse e-mail (facultatif)</label>
                            <input
                              id="profile-email"
                              type="email"
                              value={editEmail}
                              onChange={e => { setEditEmail(e.target.value); clearProfileError('email'); }}
                              autoComplete="email"
                              maxLength={254}
                              aria-invalid={profileErrors.email ? true : undefined}
                              aria-describedby={describedBy(profileErrors.email && 'profile-email-error', 'profile-email-help')}
                              className={fieldClass(profileErrors.email)}
                            />
                            <FieldError id="profile-email-error" message={profileErrors.email} />
                            <p id="profile-email-help" className={helpClass}>
                              {user.pendingEmail
                                ? `En attente de confirmation : ouvrez le lien envoyé à ${user.pendingEmail} (valable 60 minutes). Pour une autre adresse, modifiez-la puis enregistrez.`
                                : 'Utile pour vous connecter par e-mail et recevoir un lien si vous oubliez votre mot de passe. Un lien de confirmation vous sera envoyé.'}
                            </p>
                          </>
                        )}
                      </div>

                      <div>
                        <label htmlFor="profile-phone" className={labelClass}>Téléphone</label>
                        {user.phoneVerified ? (
                          <>
                            <input
                              id="profile-phone"
                              type="tel"
                              value={user.phone}
                              readOnly
                              aria-invalid={profileErrors.phone ? true : undefined}
                              aria-describedby={describedBy(profileErrors.phone && 'profile-phone-error', 'profile-phone-help')}
                              className={readOnlyField}
                            />
                            <FieldError id="profile-phone-error" message={profileErrors.phone} />
                            <p id="profile-phone-help" className={helpClass}>Numéro vérifié : pour en changer, utilisez « Changer de numéro » sur votre profil.</p>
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

                      <div className="grid gap-5 sm:grid-cols-3">
                        <div className="sm:col-span-2">
                          <label htmlFor="profile-address" className={labelClass}>Adresse de livraison par défaut</label>
                          <textarea
                            id="profile-address"
                            value={editAddress}
                            onChange={e => { setEditAddress(e.target.value); clearProfileError('address'); }}
                            autoComplete="street-address"
                            maxLength={500}
                            minLength={5}
                            rows={2}
                            placeholder="Ex : Badalabougou, près de la pharmacie…"
                            aria-invalid={profileErrors.address ? true : undefined}
                            aria-describedby={describedBy(profileErrors.address && 'profile-address-error', 'profile-address-help')}
                            className={`${fieldBase} resize-y ${profileErrors.address ? 'border-error' : 'border-line'}`}
                          />
                          <FieldError id="profile-address-error" message={profileErrors.address} />
                          <p id="profile-address-help" className={helpClass}>Les autres adresses se gèrent dans « Mes adresses de livraison ».</p>
                        </div>
                        <div>
                          <label htmlFor="profile-city" className={labelClass}>Ville</label>
                          <select
                            id="profile-city"
                            value={editCity}
                            onChange={e => { setEditCity(e.target.value); clearProfileError('city'); }}
                            aria-invalid={profileErrors.city ? true : undefined}
                            aria-describedby={describedBy(profileErrors.city && 'profile-city-error')}
                            className={`${fieldClass(profileErrors.city)} cursor-pointer`}
                          >
                            <option value="">Sélectionner une ville</option>
                            {['Bamako', 'Kati'].map(c => <option key={c} value={c}>{c}</option>)}
                          </select>
                          <FieldError id="profile-city-error" message={profileErrors.city} />
                        </div>
                      </div>

                      <section className="space-y-3 rounded-2xl border border-line bg-primary-soft/60 p-4" aria-labelledby="profile-gps-title">
                        <div className="flex items-start gap-3">
                          <LocateFixed aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                          <div>
                            <h3 id="profile-gps-title" tabIndex={-1} className="text-base font-bold text-ink focus:outline-none">Localisation GPS (facultatif)</h3>
                            <p className="mt-1 text-sm leading-6 text-ink-soft">
                              Partagez votre position pour aider le livreur à trouver votre adresse. Votre navigateur vous demandera l’autorisation ; la position ne sera enregistrée qu’après avoir sauvegardé le profil.
                            </p>
                          </div>
                        </div>
                        <LocationPicker
                          currentLat={editGps.lat ?? undefined}
                          currentLng={editGps.lng ?? undefined}
                          onLocationSelect={(lat, lng) => { setEditGps({ lat, lng }); clearProfileError('gps'); }}
                        />
                        <FieldError id="profile-gps-error" message={profileErrors.gps} />
                        {editGps.lat != null && editGps.lng != null && (
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm font-semibold text-ink">
                              Position sélectionnée : {editGps.lat.toFixed(5)}, {editGps.lng.toFixed(5)}
                            </p>
                            <button
                              type="button"
                              onClick={() => setEditGps({ lat: null, lng: null })}
                              className="min-h-11 cursor-pointer rounded-full px-3 text-sm font-bold text-red-800 transition-colors duration-200 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700"
                            >
                              Retirer la position
                            </button>
                          </div>
                        )}
                      </section>

                      <div className="space-y-5 rounded-2xl border border-line p-4">
                        <div className="flex items-center gap-2">
                          <KeyRound aria-hidden="true" className="h-5 w-5 text-primary" />
                          <h3 className="text-base font-bold text-ink">Mot de passe</h3>
                        </div>
                        <div>
                          <label htmlFor="profile-password" className={labelClass}>{user.hasPassword ? 'Nouveau mot de passe (facultatif)' : 'Définir un mot de passe (facultatif)'}</label>
                          <div className="relative">
                            <input
                              id="profile-password"
                              type={showPassword ? 'text' : 'password'}
                              value={editPassword}
                              onChange={e => { setEditPassword(e.target.value); clearProfileError('password'); }}
                              placeholder={user.hasPassword ? "Laisser vide pour garder l'actuel" : '8 caractères, lettres et chiffres'}
                              autoComplete="new-password"
                              minLength={8}
                              maxLength={128}
                              aria-invalid={profileErrors.password ? true : undefined}
                              aria-describedby={describedBy(profileErrors.password && 'profile-password-error')}
                              className={`${fieldClass(profileErrors.password)} pr-12`}
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword(!showPassword)}
                              aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                              className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-[10px] text-ink-soft transition-colors duration-200 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                              {showPassword ? <EyeOff aria-hidden="true" className="h-5 w-5" /> : <Eye aria-hidden="true" className="h-5 w-5" />}
                            </button>
                          </div>
                          <FieldError id="profile-password-error" message={profileErrors.password} />
                        </div>

                        {editPassword && user.hasPassword && (
                          <div>
                            <label htmlFor="profile-current-password" className={labelClass}>Mot de passe actuel</label>
                            <input
                              id="profile-current-password"
                              type={showPassword ? 'text' : 'password'}
                              value={editCurrentPassword}
                              onChange={e => { setEditCurrentPassword(e.target.value); clearProfileError('current_password'); }}
                              autoComplete="current-password"
                              required
                              aria-invalid={profileErrors.current_password ? true : undefined}
                              aria-describedby={describedBy(profileErrors.current_password && 'profile-current-password-error')}
                              className={fieldClass(profileErrors.current_password)}
                            />
                            <FieldError id="profile-current-password-error" message={profileErrors.current_password} />
                          </div>
                        )}
                      </div>

                      {profileErrors.form && (
                        <div id="profile-form-error" role="alert" tabIndex={-1} className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800 focus:outline-none">
                          <CircleAlert aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
                          <span>{profileErrors.form}</span>
                        </div>
                      )}

                      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                        <button
                          type="button"
                          onClick={() => setEditingProfile(false)}
                          className={`min-h-12 cursor-pointer rounded-full border border-line bg-white px-6 text-base font-bold text-ink transition-colors duration-200 hover:bg-cream ${focusRing}`}
                        >
                          Annuler
                        </button>
                        <button
                          type="submit"
                          disabled={isSaving}
                          className={`inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-full bg-primary px-6 text-base font-bold text-white shadow-lg shadow-primary/20 transition-colors duration-200 hover:bg-primary-hover active:scale-95 disabled:cursor-wait disabled:opacity-60 ${focusRing}`}
                        >
                          <CheckCircle2 aria-hidden="true" className="h-5 w-5" />
                          {isSaving ? 'Enregistrement…' : 'Enregistrer les modifications'}
                        </button>
                      </div>
                    </form>
                  </section>
                )}

                <div className={card}>
                  <AddressBookSection />
                </div>
              </div>

              <div className="min-w-0 space-y-5 lg:col-span-2">
                <div className={card}>
                  <OwnPhoneVerification />
                </div>

                <section aria-labelledby="account-security-title" className={card}>
                  <SectionTitle id="account-security-title" icon={ShieldAlert} title="Session et compte" />
                  <div className="mt-4 space-y-3">
                    <button
                      type="button"
                      onClick={() => { logout(); onClose(); }}
                      className={`flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-line bg-white px-4 text-base font-bold text-ink transition-colors duration-200 hover:bg-cream active:scale-95 ${focusRing}`}
                    >
                      <LogOut aria-hidden="true" className="h-5 w-5" />
                      Se déconnecter
                    </button>

                    {/* Compte livreur : l'API refuse la suppression (dossier d'identité conservé par Lumoo). */}
                    {isLivreur && (
                      <p className="text-sm leading-6 text-ink-soft">
                        Pour supprimer un compte livreur, contactez Lumoo :{' '}
                        <a href="mailto:contact@lumoo.ml" className="rounded font-bold text-primary underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">contact@lumoo.ml</a>
                      </p>
                    )}
                    {user.role === 'client' && !confirmingDelete && (
                      <button
                        type="button"
                        onClick={() => setConfirmingDelete(true)}
                        className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-sm font-bold text-red-800 transition-colors duration-200 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700"
                      >
                        <Trash2 aria-hidden="true" className="h-4 w-4" />
                        Supprimer mon compte
                      </button>
                    )}
                    {user.role === 'client' && confirmingDelete && (
                      <div role="group" aria-labelledby="delete-confirm-title" className="space-y-3 rounded-2xl border border-red-200 bg-red-50 p-4">
                        <p id="delete-confirm-title" className="text-base font-bold text-red-900">Supprimer définitivement votre compte ?</p>
                        <p className="text-sm leading-6 text-red-900">
                          Votre profil et votre compte de connexion seront supprimés. Vos commandes passées seront dissociées de votre compte.
                        </p>
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <button
                            type="button"
                            onClick={handleDeleteAccount}
                            disabled={deleting}
                            className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-red-700 px-4 text-sm font-bold text-white transition-colors duration-200 hover:bg-red-800 disabled:cursor-wait disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700 focus-visible:ring-offset-2"
                          >
                            <Trash2 aria-hidden="true" className="h-4 w-4" />
                            {deleting ? 'Suppression…' : 'Oui, supprimer'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmingDelete(false)}
                            disabled={deleting}
                            className={`min-h-11 flex-1 cursor-pointer rounded-full border border-line bg-white px-4 text-sm font-bold text-ink transition-colors duration-200 hover:bg-cream ${focusRing}`}
                          >
                            Annuler
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              </div>
            </div>
          ) : (
            <div id="account-panel-orders" role="tabpanel" aria-labelledby="account-tab-orders" className="space-y-4 animate-slide-up motion-reduce:animate-none">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-black text-ink sm:text-xl">
                  {isLivreur ? 'Vos livraisons' : 'Vos commandes'}
                </h2>
                <span className="shrink-0 whitespace-nowrap rounded-full bg-white px-3 py-1 text-sm font-bold text-ink ring-1 ring-line">
                  {myOrders.length} {isLivreur ? (myOrders.length > 1 ? 'livraisons' : 'livraison') : (myOrders.length > 1 ? 'commandes' : 'commande')}
                </span>
              </div>

              {ordersAreLoading && (
                <SkeletonGroup label="Chargement des commandes…" className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {repeat(4, (i) => <OrderCardSkeleton key={i} />)}
                </SkeletonGroup>
              )}
              <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {myOrders.map(order => {
                  const status = statusLabels[order.status];
                  const StatusIcon = status.icon;
                  const highlighted = initialOrderId === order.id;
                  const where = [order.address, order.deliveryDistrict, order.city].filter(Boolean).join(', ');
                  return (
                    <li key={order.id} className={`relative flex min-w-0 flex-col gap-4 rounded-[24px] border bg-white p-5 shadow-soft transition-colors duration-200 hover:border-primary/50 has-[.order-open:focus-visible]:ring-2 has-[.order-open:focus-visible]:ring-primary ${highlighted ? 'border-primary ring-2 ring-primary/20' : 'border-line'}`}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="-my-2 -ml-1 flex items-center">
                            <p className="truncate font-mono text-sm font-bold text-ink">{order.id}</p>
                            <span className="relative z-10"><CopyButton value={order.id} label="numéro de commande" size={16} /></span>
                          </div>
                          <p className="text-sm text-ink-soft">{fmtDate(order.createdAt)}</p>
                        </div>
                        <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${status.tone}`}>
                          <StatusIcon aria-hidden="true" className="h-4 w-4" />
                          {status.label}
                        </span>
                      </div>

                      <div className="space-y-1.5 rounded-2xl bg-cream p-3">
                        <p className="text-base font-bold text-ink">{order.customerName}</p>
                        {/* Livraison terminée : l'API ne renvoie plus l'adresse au livreur. */}
                        {where ? (
                          <p className="flex items-start gap-1.5 text-sm text-ink-soft">
                            <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                            <span>{where}</span>
                          </p>
                        ) : null}
                        {order.deliverySlot?.label ? (
                          <p className="flex items-start gap-1.5 text-sm font-semibold text-ink">
                            <Clock aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                            <span>Livraison prévue : {order.deliverySlot.label}</span>
                          </p>
                        ) : null}
                        {orderDeliveryFeeText(order) ? (
                          <p className="flex items-start gap-1.5 text-sm text-ink">
                            <Truck aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                            <span>Frais de livraison : <span className="font-semibold">{orderDeliveryFeeText(order)}</span></span>
                          </p>
                        ) : null}
                      </div>

                      {/* Commande à payer en ligne, pas encore payée : le client peut (re)payer d'ici. */}
                      {user.role === 'client' && order.payOnline && !order.paidAt && order.status !== 'annulee' && (
                        <div className="relative z-10"><OnlinePaymentBox order={order} onPaid={() => refreshOrders()} /></div>
                      )}

                      {!isLivreur && order.deliveryCode && (
                        <div className="rounded-2xl border border-green-200 bg-green-50 px-3 py-2">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-bold text-green-900">Code de retrait</span>
                            <span className="-my-2 flex items-center">
                              <span className="font-mono text-lg font-black tracking-widest text-green-900">{order.deliveryCode}</span>
                              <span className="relative z-10"><CopyButton value={order.deliveryCode} label="code de livraison" size={16} className="text-green-900 hover:bg-green-100" /></span>
                            </span>
                          </div>
                          <p className="mt-1 flex items-start gap-1.5 text-sm text-amber-900">
                            <ShieldAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                            À communiquer au livreur uniquement à la réception du colis.
                          </p>
                        </div>
                      )}

                      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                        <div className="flex items-center gap-2">
                          {paymentLogos[order.paymentMethod as keyof typeof paymentLogos]}
                          <span className="text-xl font-black text-primary tabular-nums">{fmt(order.amountDue ?? order.totalPrice)} F</span>
                          {order.paidAt ? <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-bold text-green-900">Payé</span> : null}
                        </div>

                        {/* Toute la carte ouvre les détails : la zone cliquable du bouton la recouvre (after:inset-0).
                            « Valider » vient après, sans z-index : sa fenêtre reste au-dessus des autres cartes. */}
                        <div className="flex flex-row-reverse items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setOpenOrderId(order.id)}
                            aria-haspopup="dialog"
                            aria-label={`Voir les détails de la commande ${order.id}`}
                            className="order-open inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-full px-2 text-sm font-bold text-primary focus:outline-none after:absolute after:inset-0 after:rounded-[24px] after:content-['']"
                          >
                            Détails <ChevronRight aria-hidden="true" className="h-4 w-4" />
                          </button>
                          {isLivreur && order.status === 'en_livraison' && (
                            <div className="relative">
                              <DeliveryValidationModal
                                order={order}
                                onValidate={(receivedBy: string) => {
                                  reloadLivreurOrders();
                                  showToast(`Commande livrée à ${receivedBy}.`);
                                }}
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {!ordersAreLoading && myOrders.length === 0 && (
                <div className="flex flex-col items-center rounded-[24px] border-2 border-dashed border-line bg-white px-6 py-14 text-center">
                  <span className="flex h-16 w-16 items-center justify-center rounded-full bg-primary-soft text-primary">
                    <PackageOpen aria-hidden="true" className="h-8 w-8" />
                  </span>
                  <p className="mt-4 text-lg font-black text-ink">{isLivreur ? 'Aucune livraison pour le moment' : 'Aucune commande pour le moment'}</p>
                  <p className="mt-1 max-w-sm text-sm leading-6 text-ink-soft">
                    {isLivreur ? 'Les livraisons qui vous sont confiées apparaîtront ici.' : 'Vos commandes et leur suivi apparaîtront ici.'}
                  </p>
                  {!isLivreur && (
                    <button
                      type="button"
                      onClick={onClose}
                      className={`mt-5 inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-full bg-primary px-6 text-base font-bold text-white shadow-lg shadow-primary/20 transition-colors duration-200 hover:bg-primary-hover active:scale-95 ${focusRing}`}
                    >
                      <ShoppingBag aria-hidden="true" className="h-5 w-5" />
                      Découvrir les produits
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {openOrder && (
        <OrderDetailsModal
          order={openOrder}
          isCourier={isLivreur}
          onClose={() => setOpenOrderId(null)}
          onPaid={() => refreshOrders()}
        />
      )}
    </div>
  );
}

function DeliveryValidationModal({ order, onValidate }: { order: Order; onValidate: (name: string) => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const [code, setCode] = useState('');
  const [receivedBy, setReceivedBy] = useState('');
  const [error, setError] = useState('');
  const close = () => { setIsOpen(false); setError(''); };
  const dialogRef = useModalDialog<HTMLDivElement>(isOpen, close);
  const titleId = `delivery-validate-title-${order.id}`;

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
        type="button"
        onClick={() => setIsOpen(true)}
        className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-primary px-4 text-sm font-bold text-white shadow-md shadow-primary/20 transition-colors duration-200 hover:bg-primary-hover active:scale-95 ${focusRing}`}
      >
        <CheckCircle2 aria-hidden="true" className="h-5 w-5" />
        Valider la livraison
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={close}>
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            onClick={e => e.stopPropagation()}
            className="w-full max-w-sm space-y-4 rounded-[24px] bg-white p-6 shadow-2xl animate-slide-up motion-reduce:animate-none focus:outline-none"
          >
            <div className="text-center">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary-soft text-primary">
                <KeyRound aria-hidden="true" className="h-7 w-7" />
              </span>
              <h3 id={titleId} className="mt-3 text-lg font-black text-ink">Validation de livraison</h3>
              <p className="mt-1 text-sm leading-6 text-ink-soft">Demandez au client le code de sécurité affiché dans son suivi de commande.</p>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor={`delivery-code-${order.id}`} className={labelClass}>Code de livraison (4 chiffres)</label>
                <input
                  id={`delivery-code-${order.id}`}
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={4}
                  value={code}
                  onChange={e => { setCode(e.target.value.replace(/\D/g, '')); setError(''); }}
                  placeholder="1234"
                  className={`${fieldBase} min-h-14 border-line text-center text-2xl font-black tracking-[0.6em]`}
                />
              </div>

              <div>
                <label htmlFor={`delivery-receiver-${order.id}`} className={labelClass}>Nom du réceptionnaire</label>
                <input
                  id={`delivery-receiver-${order.id}`}
                  type="text"
                  value={receivedBy}
                  onChange={e => { setReceivedBy(e.target.value); setError(''); }}
                  placeholder="Ex : Mme Diallo"
                  className={fieldClass()}
                />
              </div>

              {error && (
                <div role="alert" className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800">
                  <CircleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
            </div>

            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={close}
                className={`min-h-12 flex-1 cursor-pointer rounded-full border border-line bg-white text-sm font-bold text-ink transition-colors duration-200 hover:bg-cream ${focusRing}`}
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleValidate}
                disabled={code.length < 4 || !receivedBy.trim()}
                className={`min-h-12 flex-1 cursor-pointer rounded-full bg-primary text-sm font-bold text-white shadow-md shadow-primary/20 transition-colors duration-200 hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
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
