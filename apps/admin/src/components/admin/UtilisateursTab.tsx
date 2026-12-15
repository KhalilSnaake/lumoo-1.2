// Onglet Utilisateurs — extrait de AdminPanel.tsx (un fichier par onglet, chargé à la demande).
import { useState, useDeferredValue } from 'react';
import { useAuth, formatPhone } from '@lumoo/core';
import type { User } from '@lumoo/core';
import { useToast } from '../../context/ToastContext';
import { cn } from '../../utils/cn';
import type { TabParams } from './console';
import { Modal } from './shared';
import UserForm from './UserForm';
import { Avatar, EmptyState, Button, FilterTabs, Page, PageHeader, Pagination, SearchField, tdClass, thClass } from './ui';
import { Ban, CircleCheck, Pencil, Trash2, UserSearch } from 'lucide-react';

const PAGE_SIZE = 20;
type Filter = 'tous' | 'client' | 'admin' | 'bloques';

export default function UtilisateursTab({ params }: { params: TabParams }) {
  const { users, updateUser, deleteUser, isAdmin, user: currentUser } = useAuth();
  const { showToast } = useToast();
  const [search, setSearch] = useState(params.search ?? '');
  const deferredSearch = useDeferredValue(search);
  const [filter, setFilter] = useState<Filter>('tous');
  const [page, setPage] = useState(1);
  const [pendingUserId, setPendingUserId] = useState<string | null>(null);
  const [selectedUserDetail, setSelectedUserDetail] = useState<User | null>(null);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [deletingUser, setDeletingUser] = useState<User | null>(null);
  const [isDeletingUser, setIsDeletingUser] = useState(false);

  const visibleUsers = users.filter(user => user.role !== 'livreur');
  const normalizedSearch = deferredSearch.trim().toLocaleLowerCase();
  const matching = visibleUsers.filter(user => !normalizedSearch || [
    user.name,
    user.email,
    user.phone,
    formatPhone(user.phone),
    user.city,
  ].some(value => value?.toLocaleLowerCase().includes(normalizedSearch)));
  const inFilter = (user: User, f: Filter) => f === 'tous' || (f === 'bloques' ? user.blocked : user.role === f);
  const filtered = matching.filter(user => inFilter(user, filter));
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const displayed = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const joined = (user: User) => new Date(user.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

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

  const handleUpdate = async (updates: Partial<User>) => {
    if (!editingUser || pendingUserId) return;
    setPendingUserId(editingUser.id);
    try {
      const result = await updateUser(editingUser.id, updates);
      if (!result) throw new Error('Impossible de modifier l’utilisateur.');
      showToast('Utilisateur mis à jour.');
      setEditingUser(null);
      setSelectedUserDetail(result);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Impossible de modifier l’utilisateur.', 'error');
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

  const badges = (user: User) => (
    <>
      <span className={cn('inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold', user.role === 'admin' ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-ink')}>
        {user.role === 'admin' ? 'Administrateur' : 'Client'}
      </span>
      {user.blocked && <span className="ml-1.5 inline-flex rounded-full bg-red-100 px-2.5 py-1 text-xs font-bold text-red-800">Bloqué</span>}
    </>
  );
  const iconButton = 'flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl transition-colors disabled:cursor-wait disabled:opacity-50';
  const rowActions = (user: User) => (
    <div className="flex items-center justify-end gap-0.5">
      <button type="button" onClick={() => setEditingUser({ ...user })} aria-label={`Modifier ${user.name}`} title="Modifier" className={cn(iconButton, 'hover:bg-slate-100')}>
        <Pencil aria-hidden="true" className="h-[18px] w-[18px]" />
      </button>
      <button
        type="button"
        onClick={() => handleToggleBlocked(user)}
        disabled={pendingUserId === user.id}
        aria-label={`${user.blocked ? 'Réactiver' : 'Bloquer'} ${user.name}`}
        title={user.blocked ? 'Réactiver' : 'Bloquer'}
        className={cn(iconButton, user.blocked ? 'text-success hover:bg-green-50' : 'text-ink-soft hover:bg-slate-100')}
      >
        {user.blocked ? <CircleCheck aria-hidden="true" className="h-[18px] w-[18px]" /> : <Ban aria-hidden="true" className="h-[18px] w-[18px]" />}
      </button>
      {isAdmin && user.id !== currentUser?.id ? (
        <button type="button" onClick={() => setDeletingUser(user)} disabled={isDeletingUser} aria-label={`Supprimer ${user.name}`} title="Supprimer" className={cn(iconButton, 'text-error hover:bg-red-50')}>
          <Trash2 aria-hidden="true" className="h-[18px] w-[18px]" />
        </button>
      ) : <span aria-hidden="true" className="w-11" />}
    </div>
  );

  return (
    <Page>
      <PageHeader title="Utilisateurs" count={visibleUsers.length} description="Comptes clients et administrateurs. Les livreurs ont leur propre page." />

      <section className="overflow-hidden rounded-2xl border border-line bg-white">
        <div className="border-b border-line px-1">
          <FilterTabs<Filter>
            label="Comptes affichés"
            value={filter}
            onChange={value => { setFilter(value); setPage(1); }}
            options={([['tous', 'Tous'], ['client', 'Clients'], ['admin', 'Administrateurs'], ['bloques', 'Bloqués']] as const)
              .map(([value, label]) => ({ value, label, count: matching.filter(user => inFilter(user, value)).length }))}
          />
        </div>
        <div className="border-b border-line p-3">
          <SearchField value={search} onChange={value => { setSearch(value); setPage(1); }} placeholder="Nom, e-mail, téléphone ou ville" />
        </div>

        {filtered.length === 0 ? (
          <EmptyState icon={UserSearch} title="Aucun compte trouvé" message="Essayez une autre recherche ou un autre filtre." action={<Button onClick={() => { setSearch(''); setFilter('tous'); }}>Effacer les filtres</Button>} />
        ) : (
          <>
            <table className="hidden w-full text-sm lg:table">
              <thead className="border-b border-line bg-slate-50">
                <tr>
                  <th className={thClass}>Nom</th>
                  <th className={thClass}>Téléphone</th>
                  <th className={cn(thClass, 'hidden xl:table-cell')}>Ville</th>
                  <th className={cn(thClass, 'hidden xl:table-cell')}>Inscription</th>
                  <th className={thClass}>Compte</th>
                  <th className={thClass}><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {displayed.map(user => (
                  <tr key={user.id} className="transition-colors hover:bg-slate-50">
                    <td className={tdClass}>
                      <div className="flex items-center gap-3">
                        <Avatar name={user.name} src={user.avatar} />
                        <div className="min-w-0">
                          <button type="button" onClick={() => setSelectedUserDetail(user)} className="block max-w-[260px] cursor-pointer truncate text-left font-bold hover:underline">{user.name || 'Nom non renseigné'}</button>
                          <span className="block max-w-[260px] truncate text-xs text-ink-soft">{user.email || 'Sans e-mail'}</span>
                        </div>
                      </div>
                    </td>
                    <td className={cn(tdClass, 'whitespace-nowrap')}>{formatPhone(user.phone) || '–'}</td>
                    <td className={cn(tdClass, 'hidden xl:table-cell')}>{user.city || '–'}</td>
                    <td className={cn(tdClass, 'hidden whitespace-nowrap text-ink-soft xl:table-cell')}>{joined(user)}</td>
                    <td className={tdClass}>{badges(user)}</td>
                    <td className={tdClass}>{rowActions(user)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="divide-y divide-line lg:hidden">
              {displayed.map(user => (
                <li key={user.id} className="p-4">
                  <button type="button" onClick={() => setSelectedUserDetail(user)} className="flex w-full cursor-pointer items-center gap-3 text-left">
                    <Avatar name={user.name} src={user.avatar} />
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="block truncate font-bold">{user.name || 'Nom non renseigné'}</span>
                      <span className="block truncate text-ink-soft">{formatPhone(user.phone) || user.email}</span>
                    </span>
                  </button>
                  <div className="mt-1 flex items-center justify-between"><span>{badges(user)}</span>{rowActions(user)}</div>
                </li>
              ))}
            </ul>
          </>
        )}
        <Pagination page={currentPage} pageCount={pageCount} total={filtered.length} pageSize={PAGE_SIZE} itemLabel={filtered.length > 1 ? 'comptes' : 'compte'} onChange={setPage} />
      </section>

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
                className="min-h-11 flex-1 rounded-xl bg-primary px-4 text-sm font-bold text-white transition-colors hover:bg-primary-hover focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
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

      {editingUser && <UserForm user={editingUser} busy={pendingUserId === editingUser.id} onSave={handleUpdate} onClose={() => setEditingUser(null)} />}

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

    </Page>
  );
}
