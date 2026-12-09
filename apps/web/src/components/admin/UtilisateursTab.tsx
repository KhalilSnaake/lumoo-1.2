// Onglet Utilisateurs — extrait de AdminPanel.tsx (un fichier par onglet, chargé à la demande).
import { useState, useDeferredValue } from 'react';
import { useAuth, formatPhone } from '@lumoo/core';
import type { User, UserRole } from '@lumoo/core';
import { useToast } from '../../context/ToastContext';
import PhoneInput from '../PhoneInput';
import { Modal } from './shared';

export default function UtilisateursTab() {
  const { users, updateUser, deleteUser, isAdmin, user: currentUser } = useAuth();
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [roleFilter, setRoleFilter] = useState<'tous' | 'client' | 'admin'>('tous');
  const [statusFilter, setStatusFilter] = useState<'tous' | 'actifs' | 'bloques'>('tous');
  const [pendingUserId, setPendingUserId] = useState<string | null>(null);
  const [selectedUserDetail, setSelectedUserDetail] = useState<User | null>(null);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [deletingUser, setDeletingUser] = useState<User | null>(null);
  const [isDeletingUser, setIsDeletingUser] = useState(false);

  const visibleUsers = users.filter(user => user.role !== 'livreur');
  const normalizedSearch = deferredSearch.trim().toLocaleLowerCase();
  const filtered = visibleUsers.filter(user => {
    const matchesSearch = !normalizedSearch || [
      user.name,
      user.email,
      user.phone,
      user.city,
    ].some(value => value?.toLocaleLowerCase().includes(normalizedSearch));
    const matchesRole = roleFilter === 'tous' || user.role === roleFilter;
    const matchesStatus = statusFilter === 'tous'
      || (statusFilter === 'bloques' ? user.blocked : !user.blocked);
    return matchesSearch && matchesRole && matchesStatus;
  });

  const handleToggleBlocked = async (user: User) => {
    if (pendingUserId) return;
    setPendingUserId(user.id);
    try {
      const updated = await updateUser(user.id, { blocked: !user.blocked });
      if (!updated) throw new Error('Le statut du compte n’a pas pu être modifié.');
      if (selectedUserDetail?.id === user.id) setSelectedUserDetail(updated);
      showToast(user.blocked ? 'Compte réactivé.' : 'Compte bloqué.');
    } catch (error) {
      showToast('Erreur : ' + (error instanceof Error ? error.message : 'Impossible de modifier le statut du compte.'), 'error');
    } finally {
      setPendingUserId(null);
    }
  };

  const handleUpdate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingUser || pendingUserId) return;
    if ((editingUser.gps_lat == null) !== (editingUser.gps_lng == null)) {
      showToast('Renseignez les deux coordonnées GPS ou laissez-les vides.', 'error');
      return;
    }
    if (
      (editingUser.gps_lat != null && (editingUser.gps_lat < -90 || editingUser.gps_lat > 90))
      || (editingUser.gps_lng != null && (editingUser.gps_lng < -180 || editingUser.gps_lng > 180))
    ) {
      showToast('Les coordonnées GPS sont hors limites.', 'error');
      return;
    }

    setPendingUserId(editingUser.id);
    const updates: Partial<User> = {
      name: editingUser.name.trim(),
      phone: editingUser.phone.trim(),
      role: editingUser.role,
      address: editingUser.address?.trim() ?? '',
      city: editingUser.city?.trim() ?? '',
      gps_lat: editingUser.gps_lat ?? null,
      gps_lng: editingUser.gps_lng ?? null,
    };
    try {
      const result = await updateUser(editingUser.id, updates);
      if (result) {
        showToast('Utilisateur mis à jour ✅');
        setEditingUser(null);
        setSelectedUserDetail(result);
      } else {
        showToast('Erreur lors de la mise à jour', 'error');
      }
    } catch (error) {
      showToast('Erreur : ' + (error instanceof Error ? error.message : 'Impossible de modifier l’utilisateur.'), 'error');
    } finally {
      setPendingUserId(null);
    }
  };

  const handleDeleteUser = async () => {
    if (!deletingUser || !isAdmin || isDeletingUser) return;
    setIsDeletingUser(true);
    try {
      const warning = await deleteUser(deletingUser.id);
      setEditingUser(null);
      setSelectedUserDetail(null);
      setDeletingUser(null);
      showToast(warning ?? `Le compte de ${deletingUser.name} a été supprimé.`);
    } catch (error) {
      showToast('Erreur : ' + (error instanceof Error ? error.message : 'Impossible de supprimer cet utilisateur.'), 'error');
    } finally {
      setIsDeletingUser(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <header className="flex flex-col gap-4 rounded-3xl border border-green-100 bg-gradient-to-br from-white via-white to-green-50 p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <p className="text-sm font-bold uppercase tracking-wider text-green-800">Espace administration</p>
          <h3 className="mt-1 text-2xl font-black text-gray-900">Gestion des utilisateurs</h3>
          <p className="mt-1 text-sm text-gray-700">Retrouvez les comptes clients et administrateurs.</p>
        </div>
      </header>

      <section aria-label="Résumé des utilisateurs" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          { label: 'Comptes affichés', value: visibleUsers.length, color: 'text-gray-900', icon: 'M16 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2m16 0v-2a4 4 0 00-3-3.87M12 7a4 4 0 11-8 0 4 4 0 018 0zm8 4a4 4 0 10-3-6.87' },
          { label: 'Clients', value: visibleUsers.filter(user => user.role === 'client').length, color: 'text-green-800', icon: 'M16 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2m16 0v-2a4 4 0 00-3-3.87M12 7a4 4 0 11-8 0 4 4 0 018 0zm8 4a4 4 0 10-3-6.87' },
          { label: 'Comptes bloqués', value: visibleUsers.filter(user => user.blocked).length, color: 'text-red-800', icon: 'M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z' },
        ].map(metric => (
          <div key={metric.label} className="flex items-center gap-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gray-100 ${metric.color}`}>
              <svg aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d={metric.icon} />
              </svg>
            </div>
            <div>
              <p className="text-2xl font-black text-gray-900">{metric.value}</p>
              <p className="text-sm font-medium text-gray-700">{metric.label}</p>
            </div>
          </div>
        ))}
      </section>

      <section aria-label="Rechercher et filtrer les utilisateurs" className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="relative">
          <label htmlFor="users-search" className="sr-only">Rechercher un utilisateur</label>
          <svg aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <circle cx="11" cy="11" r="7" strokeWidth={2} />
            <path strokeLinecap="round" strokeWidth={2} d="m20 20-4-4" />
          </svg>
          <input
            id="users-search"
            type="search"
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Rechercher par nom, e-mail, téléphone ou ville"
            className="min-h-12 w-full rounded-xl border border-gray-300 bg-gray-50 py-3 pl-12 pr-4 text-base text-gray-900 outline-none transition-colors placeholder:text-gray-600 focus:border-green-700 focus:bg-white focus:ring-2 focus:ring-green-100"
          />
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <fieldset className="min-w-0">
            <legend className="mb-2 text-xs font-bold uppercase tracking-wide text-gray-700">Type de compte</legend>
            <div className="flex flex-wrap gap-2">
              {([
                ['tous', 'Tous'],
                ['client', 'Clients'],
                ['admin', 'Administrateurs'],
              ] as const).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={roleFilter === value}
                  onClick={() => setRoleFilter(value)}
                  className={`min-h-11 rounded-full border px-4 text-sm font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-green-700 focus:ring-offset-1 ${roleFilter === value ? 'border-green-800 bg-green-800 text-white' : 'border-gray-300 bg-white text-gray-800 hover:bg-gray-50'}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="min-w-0">
            <legend className="mb-2 text-xs font-bold uppercase tracking-wide text-gray-700">Statut</legend>
            <div className="flex flex-wrap gap-2">
              {([
                ['tous', 'Tous'],
                ['actifs', 'Actifs'],
                ['bloques', 'Bloqués'],
              ] as const).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={statusFilter === value}
                  onClick={() => setStatusFilter(value)}
                  className={`min-h-11 rounded-full border px-4 text-sm font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-green-700 focus:ring-offset-1 ${statusFilter === value ? 'border-green-800 bg-green-800 text-white' : 'border-gray-300 bg-white text-gray-800 hover:bg-gray-50'}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
        </div>
        <p className="text-sm text-gray-700" role="status" aria-live="polite">
          {filtered.length} résultat{filtered.length === 1 ? '' : 's'} sur {visibleUsers.length} compte{visibleUsers.length === 1 ? '' : 's'}
        </p>
      </section>

      {filtered.length ? (
        <section aria-label="Liste des utilisateurs" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map(user => {
            const isImageAvatar = user.avatar?.startsWith('http');
            const initials = user.name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toLocaleUpperCase() || '?';
            return (
              <article key={user.id} className={`rounded-2xl border bg-white p-4 shadow-sm transition-shadow hover:shadow-md sm:p-5 ${user.blocked ? 'border-red-200 bg-red-50/40' : 'border-gray-200'}`}>
                <div className="flex min-w-0 items-start gap-4">
                  <div className={`flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border text-lg font-black ${user.blocked ? 'border-red-200 bg-red-100 text-red-900' : user.role === 'admin' ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-green-200 bg-green-50 text-green-900'}`}>
                    {isImageAvatar
                      ? <img src={user.avatar} alt="" loading="lazy" className="h-full w-full object-cover" />
                      : initials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="break-words text-base font-bold text-gray-900">{user.name || 'Nom non renseigné'}</h4>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${user.role === 'admin' ? 'bg-amber-100 text-amber-950' : 'bg-green-100 text-green-900'}`}>
                        {user.role === 'admin' ? 'Administrateur' : 'Client'}
                      </span>
                    </div>
                    <p className="mt-2 break-all text-sm text-gray-800">{user.email || 'E-mail non renseigné'}</p>
                    <p className="mt-1 text-sm text-gray-700">{formatPhone(user.phone) || 'Téléphone non renseigné'}</p>
                    {user.city && <p className="mt-1 text-sm text-gray-700">{user.city}</p>}
                  </div>
                  <span className={`hidden shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold sm:inline-flex ${user.blocked ? 'bg-red-100 text-red-900' : 'bg-green-100 text-green-900'}`}>
                    <span aria-hidden="true" className={`h-2 w-2 rounded-full ${user.blocked ? 'bg-red-700' : 'bg-green-700'}`} />
                    {user.blocked ? 'Bloqué' : 'Actif'}
                  </span>
                </div>
                <div className="mt-4 flex flex-col gap-2 border-t border-gray-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
                  <span className={`inline-flex min-h-8 items-center gap-2 text-sm font-semibold sm:hidden ${user.blocked ? 'text-red-900' : 'text-green-900'}`}>
                    <span aria-hidden="true" className={`h-2 w-2 rounded-full ${user.blocked ? 'bg-red-700' : 'bg-green-700'}`} />
                    {user.blocked ? 'Compte bloqué' : 'Compte actif'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedUserDetail(user)}
                    className="min-h-11 rounded-xl px-3 text-left text-sm font-bold text-gray-800 transition-colors hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-green-700 sm:mr-auto"
                  >
                    Voir le profil
                  </button>
                  <div className="grid grid-cols-2 gap-2 sm:flex">
                    <button
                      type="button"
                      onClick={() => setEditingUser({ ...user })}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white px-3 text-sm font-bold text-gray-800 transition-colors hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-green-700 focus:ring-offset-1"
                    >
                      <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m16.862 4.487 2.651 2.651M8 16l8.862-8.862a1.875 1.875 0 112.652 2.652L10.652 18.65a4 4 0 01-1.697 1.01L5 21l1.34-3.955A4 4 0 017.35 15.35z" />
                      </svg>
                      Modifier
                    </button>
                    {isAdmin && user.id !== currentUser?.id && (
                      <button
                        type="button"
                        onClick={() => setDeletingUser(user)}
                        disabled={isDeletingUser}
                        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-red-300 bg-red-50 px-2 text-sm font-bold text-red-900 transition-colors hover:bg-red-100 focus:outline-none focus:ring-2 focus:ring-red-700 focus:ring-offset-1 disabled:cursor-wait disabled:opacity-60 sm:px-3"
                      >
                        <svg aria-hidden="true" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M9 7V4h6v3m-12 0h18" />
                        </svg>
                        Supprimer
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleToggleBlocked(user)}
                      disabled={pendingUserId === user.id}
                      className={`min-h-11 rounded-xl border px-3 text-sm font-bold transition-colors focus:outline-none focus:ring-2 focus:ring-offset-1 disabled:cursor-wait disabled:opacity-60 ${user.blocked ? 'border-green-300 bg-green-50 text-green-900 hover:bg-green-100 focus:ring-green-700' : 'border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100 focus:ring-amber-700'}`}
                    >
                      {pendingUserId === user.id ? 'Mise à jour…' : user.blocked ? 'Réactiver' : 'Bloquer'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 text-gray-600">
            <svg aria-hidden="true" className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <circle cx="11" cy="11" r="7" strokeWidth={2} />
              <path strokeLinecap="round" strokeWidth={2} d="m20 20-4-4" />
            </svg>
          </div>
          <h4 className="mt-4 text-base font-bold text-gray-900">Aucun utilisateur trouvé</h4>
          <p className="mt-1 text-sm text-gray-700">Essayez un autre terme ou modifiez les filtres.</p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setRoleFilter('tous');
              setStatusFilter('tous');
            }}
            className="mt-4 min-h-11 rounded-xl px-4 text-sm font-bold text-green-800 transition-colors hover:bg-green-50 focus:outline-none focus:ring-2 focus:ring-green-700"
          >
            Effacer les filtres
          </button>
        </div>
      )}

      {selectedUserDetail && (
        <Modal title="Profil utilisateur" onClose={() => setSelectedUserDetail(null)}>
          <div className="space-y-6">
            <div className="flex flex-col items-center space-y-3 text-center">
              <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-3xl border border-gray-200 bg-green-50 text-3xl font-black text-green-900">
                {selectedUserDetail.avatar?.startsWith('http')
                  ? <img src={selectedUserDetail.avatar} alt="" className="h-full w-full object-cover" />
                  : selectedUserDetail.name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toLocaleUpperCase() || '?'}
              </div>
              <div>
                <h2 className="text-xl font-black text-gray-900">{selectedUserDetail.name}</h2>
                <span className={`mt-2 inline-flex rounded-full px-3 py-1 text-sm font-bold ${selectedUserDetail.role === 'admin' ? 'bg-amber-100 text-amber-950' : 'bg-green-100 text-green-900'}`}>
                  {selectedUserDetail.role === 'admin' ? 'Administrateur' : 'Client'}
                </span>
              </div>
            </div>
            <dl className="space-y-4 rounded-2xl border border-gray-200 bg-gray-50 p-5">
              <div>
                <dt className="text-xs font-bold uppercase tracking-wide text-gray-700">E-mail</dt>
                <dd className="mt-1 break-all text-base font-semibold text-gray-900">{selectedUserDetail.email || 'Non renseigné'}</dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wide text-gray-700">Téléphone</dt>
                <dd className="mt-1 text-base font-semibold text-gray-900">
                  {formatPhone(selectedUserDetail.phone) || 'Non renseigné'}
                  {selectedUserDetail.phone ? (
                    <span className="ml-2 text-sm font-medium text-gray-700">
                      {selectedUserDetail.phoneVerified ? '(vérifié par code WhatsApp)' : '(non vérifié)'}
                    </span>
                  ) : null}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wide text-gray-700">Statut du compte</dt>
                <dd className={`mt-1 text-base font-bold ${selectedUserDetail.blocked ? 'text-red-800' : 'text-green-800'}`}>
                  {selectedUserDetail.blocked ? 'Bloqué' : 'Actif'}
                </dd>
              </div>
            </dl>
            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  setEditingUser({ ...selectedUserDetail });
                  setSelectedUserDetail(null);
                }}
                className="min-h-11 flex-1 rounded-xl bg-green-700 px-4 text-sm font-bold text-white transition-colors hover:bg-green-800 focus:outline-none focus:ring-2 focus:ring-green-700 focus:ring-offset-2"
              >
                Modifier le compte
              </button>
              <button
                type="button"
                onClick={() => setSelectedUserDetail(null)}
                className="min-h-11 flex-1 rounded-xl border border-gray-300 bg-white px-4 text-sm font-bold text-gray-800 transition-colors hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-500"
              >
                Fermer
              </button>
            </div>
          </div>
        </Modal>
      )}

      {editingUser && (
        <Modal
          title="Modifier l’utilisateur"
          onClose={() => {
            if (pendingUserId !== editingUser.id) setEditingUser(null);
          }}
          size="lg"
        >
          <form onSubmit={handleUpdate} className="space-y-5">
            <section className="space-y-4 rounded-2xl border border-gray-200 p-4">
              <div>
                <h4 className="font-bold text-gray-900">Informations du compte</h4>
                <p className="mt-1 text-sm text-gray-700">Modifiez les coordonnées et le rôle de cet utilisateur.</p>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="edit-user-name" className="mb-1 block text-sm font-semibold text-gray-800">Nom complet</label>
                  <input
                    id="edit-user-name"
                    type="text"
                    value={editingUser.name}
                    onChange={event => setEditingUser({ ...editingUser, name: event.target.value })}
                    autoComplete="name"
                    minLength={2}
                    maxLength={120}
                    required
                    className="min-h-11 w-full rounded-xl border border-gray-300 bg-gray-50 px-4 py-3 text-base text-gray-900 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-100"
                  />
                </div>
                <div>
                  <label htmlFor="edit-user-email" className="mb-1 block text-sm font-semibold text-gray-800">Adresse e-mail</label>
                  <input
                    id="edit-user-email"
                    type="email"
                    value={editingUser.email}
                    readOnly
                    autoComplete="email"
                    className="min-h-11 w-full rounded-xl border border-gray-300 bg-gray-100 px-4 py-3 text-base text-gray-700"
                  />
                  <p className="mt-1 text-xs text-gray-600">L’adresse e-mail ne peut pas être modifiée ici.</p>
                </div>
                <div>
                  <label htmlFor="edit-user-phone" className="mb-1 block text-sm font-semibold text-gray-800">Téléphone</label>
                  <PhoneInput
                    id="edit-user-phone"
                    value={editingUser.phone}
                    onChange={phone => setEditingUser({ ...editingUser, phone })}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="edit-user-role" className="mb-1 block text-sm font-semibold text-gray-800">Rôle</label>
                  <select
                    id="edit-user-role"
                    value={editingUser.role}
                    onChange={event => setEditingUser({ ...editingUser, role: event.target.value as UserRole })}
                    className="min-h-11 w-full rounded-xl border border-gray-300 bg-gray-50 px-4 py-3 text-base text-gray-900 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-100"
                  >
                    <option value="client">Client</option>
                    <option value="admin">Administrateur</option>
                  </select>
                  <p className="mt-1 text-sm text-gray-600">Pour ajouter un livreur, utilisez l'onglet Livreurs (pièce d'identité et garant obligatoires).</p>
                </div>
              </div>
            </section>

            <section className="space-y-4 rounded-2xl border border-gray-200 p-4">
              <div>
                <h4 className="font-bold text-gray-900">Adresse de livraison</h4>
                <p className="mt-1 text-sm text-gray-700">Ces informations peuvent être utilisées pour faciliter les livraisons.</p>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="edit-user-address" className="mb-1 block text-sm font-semibold text-gray-800">Adresse complète</label>
                  <textarea
                    id="edit-user-address"
                    value={editingUser.address ?? ''}
                    onChange={event => setEditingUser({ ...editingUser, address: event.target.value })}
                    autoComplete="street-address"
                    minLength={editingUser.address?.trim() ? 5 : undefined}
                    maxLength={500}
                    rows={2}
                    placeholder="Quartier, rue et point de repère"
                    className="w-full resize-y rounded-xl border border-gray-300 bg-gray-50 px-4 py-3 text-base text-gray-900 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-100"
                  />
                </div>
                <div>
                  <label htmlFor="edit-user-city" className="mb-1 block text-sm font-semibold text-gray-800">Ville</label>
                  <select
                    id="edit-user-city"
                    value={editingUser.city ?? ''}
                    onChange={event => setEditingUser({ ...editingUser, city: event.target.value })}
                    className="min-h-11 w-full rounded-xl border border-gray-300 bg-gray-50 px-4 py-3 text-base text-gray-900 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-100"
                  >
                    <option value="">Sélectionner une ville</option>
                    {['Bamako', 'Sikasso', 'Kayes', 'Ségou', 'Mopti', 'Gao', 'Tombouctou', 'Koulikoro'].map(city => (
                      <option key={city} value={city}>{city}</option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            <section className="space-y-4 rounded-2xl border border-gray-200 p-4">
              <div>
                <h4 className="font-bold text-gray-900">Position GPS (facultative)</h4>
                <p className="mt-1 text-sm text-gray-700">Renseignez les coordonnées ensemble ou laissez les deux champs vides.</p>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="edit-user-gps-lat" className="mb-1 block text-sm font-semibold text-gray-800">Latitude</label>
                  <input
                    id="edit-user-gps-lat"
                    type="number"
                    inputMode="decimal"
                    min={-90}
                    max={90}
                    step="any"
                    value={editingUser.gps_lat ?? ''}
                    onChange={event => setEditingUser({ ...editingUser, gps_lat: event.target.value === '' ? null : Number(event.target.value) })}
                    className="min-h-11 w-full rounded-xl border border-gray-300 bg-gray-50 px-4 py-3 text-base text-gray-900 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-100"
                  />
                </div>
                <div>
                  <label htmlFor="edit-user-gps-lng" className="mb-1 block text-sm font-semibold text-gray-800">Longitude</label>
                  <input
                    id="edit-user-gps-lng"
                    type="number"
                    inputMode="decimal"
                    min={-180}
                    max={180}
                    step="any"
                    value={editingUser.gps_lng ?? ''}
                    onChange={event => setEditingUser({ ...editingUser, gps_lng: event.target.value === '' ? null : Number(event.target.value) })}
                    className="min-h-11 w-full rounded-xl border border-gray-300 bg-gray-50 px-4 py-3 text-base text-gray-900 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-100"
                  />
                </div>
              </div>
            </section>

            <div className="flex flex-col-reverse gap-3 border-t border-gray-200 pt-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                disabled={pendingUserId === editingUser.id}
                className="min-h-11 rounded-xl border border-gray-300 px-5 text-sm font-bold text-gray-800 transition-colors hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={pendingUserId === editingUser.id}
                className="min-h-11 rounded-xl bg-green-700 px-5 text-sm font-bold text-white transition-colors hover:bg-green-800 focus:outline-none focus:ring-2 focus:ring-green-700 focus:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
              >
                {pendingUserId === editingUser.id ? 'Enregistrement…' : 'Enregistrer les modifications'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {isAdmin && deletingUser && (
        <Modal
          title="Confirmer la suppression"
          onClose={() => {
            if (!isDeletingUser) setDeletingUser(null);
          }}
          size="sm"
        >
          <div role="alertdialog" aria-modal="true" aria-labelledby="delete-user-title" aria-describedby="delete-user-description">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-800">
              <svg aria-hidden="true" className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v4m0 4h.01M10.29 3.86l-8.2 14.2A2 2 0 003.82 21h16.36a2 2 0 001.73-2.94l-8.2-14.2a2 2 0 00-3.42 0z" />
              </svg>
            </div>
            <h4 id="delete-user-title" className="mt-4 text-center text-lg font-bold text-gray-900">
              Supprimer le compte de {deletingUser.name} ?
            </h4>
            <p id="delete-user-description" className="mt-2 text-center text-sm leading-6 text-gray-700">
              Le compte et le profil seront supprimés. Ses commandes seront conservées, mais dissociées de cet utilisateur. Cette action est irréversible.
            </p>
            {deletingUser.role === 'admin' && (
              <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-center text-sm font-semibold text-amber-950">
                C’est un administrateur : il perdra immédiatement tout accès à l’espace admin.
              </p>
            )}
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setDeletingUser(null)}
                disabled={isDeletingUser}
                autoFocus
                className="min-h-11 rounded-xl border border-gray-300 px-4 text-sm font-bold text-gray-800 transition-colors hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleDeleteUser}
                disabled={isDeletingUser}
                className="min-h-11 rounded-xl bg-red-700 px-4 text-sm font-bold text-white transition-colors hover:bg-red-800 focus:outline-none focus:ring-2 focus:ring-red-700 focus:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
              >
                {isDeletingUser ? 'Suppression…' : 'Confirmer la suppression'}
              </button>
            </div>
          </div>
        </Modal>
      )}

    </div>
  );
}
