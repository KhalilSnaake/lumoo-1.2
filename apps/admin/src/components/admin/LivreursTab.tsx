// Onglet Livreurs — extrait de AdminPanel.tsx (un fichier par onglet, chargé à la demande).
import { useState, useEffect } from 'react';
import { useOrders, useAuth, apiGetLivreurVerification, formatPhone } from '@lumoo/core';
import type { Order, OrderStatus, User } from '@lumoo/core';
import { useToast } from '../../context/ToastContext';
import type { TabParams } from './console';
import { useModalDialog } from '../../hooks/useModalDialog';
import LivreurForm, { type LivreurFormValues } from './LivreurForm';
import { statusLabels, Modal } from './shared';
import { Button, EmptyState, fmtMoney, Page, PageHeader } from './ui';
import { Bike, Plus } from 'lucide-react';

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
      <a href={url} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center justify-center border-t border-gray-100 px-3 text-sm font-semibold text-green-800 underline decoration-green-300 underline-offset-2 hover:bg-green-50 focus:outline-none focus:ring-2 focus:ring-primary">
        Ouvrir le justificatif
      </a>
    </div>
  );
}

export default function LivreursTab({ params }: { params?: TabParams }) {
  const { users, updateUser, createUser, updateLivreur, deleteLivreur, isAdmin } = useAuth();
  const { orders } = useOrders();
  const { showToast } = useToast();
  const [showAdd, setShowAdd] = useState(false);
  const [selectedLivreur, setSelectedLivreur] = useState<User | null>(() => users.find((u) => u.role === 'livreur' && u.id === params?.livreurId) ?? null);
  const [editingLivreur, setEditingLivreur] = useState<User | null>(null);
  const [deletingLivreur, setDeletingLivreur] = useState<User | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const livreurs = users.filter(u => u.role === 'livreur');

  const handleCreate = async ({ name, email, phone, password, address, ...dossier }: LivreurFormValues) => {
    try {
      const created = await createUser({ name, email, phone, password, role: 'livreur', address }, dossier);
      if (!created) throw new Error('Impossible de créer le compte livreur.');
      showToast('Compte livreur créé.');
      setShowAdd(false);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Impossible de créer le compte livreur.', 'error');
    }
  };

  const handleUpdate = async ({ password, ...input }: LivreurFormValues) => {
    if (!editingLivreur || !isAdmin) return;
    try {
      await updateLivreur(editingLivreur.id, { ...input, password: password || undefined });
      showToast('Livreur mis à jour.');
      setEditingLivreur(null);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Impossible de modifier le livreur.', 'error');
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
    <Page>
      <PageHeader
        title="Livreurs"
        count={livreurs.length}
        description="Comptes, dossiers d'identité et livraisons confiées."
        actions={isAdmin && <Button variant="primary" icon={Plus} onClick={() => setShowAdd(true)}>Nouveau livreur</Button>}
      />
      {livreurs.length === 0 && (
        <div className="rounded-2xl border border-line bg-white"><EmptyState icon={Bike} title="Aucun livreur" message="Ajoutez un livreur pour pouvoir lui confier des commandes." /></div>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {livreurs.map(l => {
          const count = orders.filter(o => o.livreurId === l.id).length;
          return (
            <article key={l.id} className={`overflow-hidden rounded-2xl border bg-white shadow-sm transition-shadow hover:shadow-md ${l.blocked ? 'border-red-200' : 'border-gray-200'}`}>
              <div className="p-5">
                <button
                  type="button"
                  onClick={() => setSelectedLivreur(l)}
                  aria-label={`Afficher les informations de ${l.name} et de son garant`}
                  aria-haspopup="dialog"
                  className="w-full rounded-xl text-left transition-colors hover:bg-green-50/70 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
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
                  <button type="button" onClick={() => updateUser(l.id, { blocked: !l.blocked })} className={`min-h-11 rounded-xl px-3 text-sm font-bold transition-colors focus:outline-none focus:ring-2 ${l.blocked ? 'bg-green-50 text-green-800 hover:bg-green-100 focus:ring-primary' : 'bg-amber-50 text-amber-900 hover:bg-amber-100 focus:ring-amber-600'}`}>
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
        <LivreurForm livreur={editingLivreur} onClose={() => setEditingLivreur(null)} onSave={handleUpdate} />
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
      {isAdmin && showAdd && <LivreurForm onClose={() => setShowAdd(false)} onSave={handleCreate} />}
    </Page>
  );
}


function LivreurOrdersModal({ livreur, onClose, onEdit }: { livreur: User; onClose: () => void; onEdit: () => void }) {
  const ref = useModalDialog<HTMLDivElement>(true, onClose);
  const { orders } = useOrders();
  const { isAdmin } = useAuth();
  const livreurOrders = orders.filter(o => o.livreurId === livreur.id);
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
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="livreur-dossier-title" className="bg-white rounded-3xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl animate-slide-up overflow-hidden">
        <div className="p-6 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl overflow-hidden bg-orange-100 flex items-center justify-center text-2xl border shadow-sm shrink-0">
              {livreur.avatar.startsWith('http')
                ? <img src={livreur.avatar} alt={`Photo de ${livreur.name}`} className="w-full h-full object-cover" />
                : <span className="text-lg font-black text-orange-800">{livreur.name.trim().charAt(0).toLocaleUpperCase()}</span>}
            </div>
            <div><h3 id="livreur-dossier-title" className="font-bold text-xl text-gray-800">Dossier de {livreur.name}</h3><p className="text-xs text-gray-600">{livreurOrders.length} commandes</p></div>
          </div>
          <button type="button" onClick={onClose} aria-label="Fermer le dossier du livreur" className="w-11 h-11 rounded-full bg-gray-100 hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-primary flex items-center justify-center transition-colors"><svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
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
                  <button type="button" onClick={onEdit} className="min-h-11 rounded-xl bg-primary px-4 text-sm font-bold text-white transition-colors hover:bg-primary-hover focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2">
                    Modifier le livreur et son dossier
                  </button>
                  <div className="flex flex-wrap gap-3">
                    {verificationDocuments && (
                      <>
                        <a href={verificationDocuments.courier.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 font-semibold text-green-800 underline decoration-green-300 underline-offset-2 hover:bg-green-50 focus:outline-none focus:ring-2 focus:ring-primary">
                          Ouvrir la pièce du livreur
                        </a>
                        <a href={verificationDocuments.guarantor.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 font-semibold text-green-800 underline decoration-green-300 underline-offset-2 hover:bg-green-50 focus:outline-none focus:ring-2 focus:ring-primary">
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
                  <button type="button" onClick={onEdit} className="min-h-11 rounded-xl bg-primary px-4 text-sm font-bold text-white transition-colors hover:bg-primary-hover focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2">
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
                        <div className="pt-2 flex justify-between items-center border-t border-gray-200/50"><span className="text-xs font-bold text-green-600">{fmtMoney(o.totalPrice)}</span></div>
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
