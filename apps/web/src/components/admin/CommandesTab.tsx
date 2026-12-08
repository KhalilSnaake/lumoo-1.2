// Onglet Commandes — extrait de AdminPanel.tsx (un fichier par onglet, chargé à la demande).
import { useState, useRef, useEffect } from 'react';
import { useOrders, useAuth, paymentModeLabel, apiGetPaymentProofUrl, apiUploadPaymentProof, apiDeletePaymentProof, errorMessage, formatPhone } from '@lumoo/core';
import type { Order, OrderStatus } from '@lumoo/core';
import { useToast } from '../../context/ToastContext';
import { SkeletonGroup, OrderCardSkeleton, repeat } from '../Skeleton';
import { paymentLogos, paymentNames, statusLabels, DeliveryProofBadge, statusFlow, Modal } from './shared';
import { ExternalLink, FileText, MessageCircle, RefreshCw, Trash2 } from 'lucide-react';
import ActionButton from '../ActionButton';
import CopyButton from '../CopyButton';

export default function CommandesTab({ initialSearch = '' }: { initialSearch?: string }) {
  const { orders, refreshOrders, updateOrderStatus, updateOrder, deleteOrder, loading: ordersLoading } = useOrders();
  const { users } = useAuth();
  const { showToast } = useToast();
  const [search, setSearch] = useState(initialSearch);
  const [filter, setFilter] = useState<OrderStatus | 'all'>('all');
  const [selectedOrderDetails, setSelectedOrderDetails] = useState<Order | null>(null);

  useEffect(() => {
    if (initialSearch) {
      setSearch(initialSearch);
    }
  }, [initialSearch]);

  const livreurs = users.filter(u => u.role === 'livreur' && !u.blocked);
  const fmt = (p: number) => p.toLocaleString('fr-FR');
  const fmtDate = (d: string) => new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  const filtered = orders.filter(o => {
    const matchStatus = filter === 'all' || o.status === filter;
    const q = search.toLowerCase();
    return matchStatus && (!q || o.customerName.toLowerCase().includes(q) || o.id.toLowerCase().includes(q));
  });

  const notifyOnWhatsApp = (order: Order) => {
    const msg = encodeURIComponent(`Bonjour ${order.customerName}, votre commande ${order.id} sur Lumoo est passée au statut : ${statusLabels[order.status].label}. Suivez-la ici : ${window.location.origin}`);
    window.open(`https://wa.me/${order.customerPhone.replace(/[^\d]/g, '')}?text=${msg}`, '_blank');
  };

  const getNextStatusAction = (order: Order) => {
    const idx = statusFlow.indexOf(order.status);
    if (idx < statusFlow.length - 1) {
      const next = statusFlow[idx + 1];
      const label =
        order.status === 'en_attente' ? 'Confirmer' :
        order.status === 'confirmee' ? 'Préparer' :
        order.status === 'en_preparation' ? 'Livrer' :
        order.status === 'en_livraison' ? 'Terminer' : 'Suivant';

      return (
        <button
          onClick={async (e) => {
            e.stopPropagation();
            if (next === 'en_livraison' && !order.livreurId) {
              showToast('⚠️ Veuillez assigner un livreur avant la livraison', 'error');
              return;
            }
            try {
              await updateOrderStatus(order.id, next);
              showToast(`Commande : ${statusLabels[next].label}`);
            } catch (err) {
              showToast(errorMessage(err, "Le statut n'a pas pu être modifié."), 'error');
            }
          }}
          className={`shrink-0 min-h-11 px-3 text-xs font-bold rounded-xl transition-all active:scale-95 motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-700 focus-visible:ring-offset-2 ${
            (order.status === 'en_preparation' && !order.livreurId)
            ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
            : 'bg-green-700 text-white hover:bg-green-600 shadow-sm'
          }`}
        >
          {label}
        </button>
      );
    }
    return null;
  };

  // Payment proof upload functionality
  const paymentProofFileInputRef = useRef<HTMLInputElement>(null);
  const [isUploadingPaymentProof, setIsUploadingPaymentProof] = useState(false);
  const [currentUploadOrder, setCurrentUploadOrder] = useState<Order | null>(null);

  const uploadPaymentProof = (order: Order) => {
    setCurrentUploadOrder(order);
    paymentProofFileInputRef.current?.click();
  };

  const openPaymentProof = async (orderId: string) => {
    // Ouvre l'onglet tout de suite (sinon le navigateur bloque la fenêtre après l'attente réseau).
    const tab = window.open('', '_blank');
    try {
      const url = await apiGetPaymentProofUrl(orderId);
      if (tab) { tab.opener = null; tab.location.href = url; } else window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      tab?.close();
      showToast(errorMessage(err, "Impossible d'ouvrir la preuve de paiement"), 'error');
    }
  };

  const handlePaymentProofUpload = async (e: React.ChangeEvent<HTMLInputElement>, order: Order) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Contrôle rapide côté écran ; le vrai contrôle (type réel du fichier, taille) est fait par l'API.
    const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!validTypes.includes(file.type)) {
      showToast('Format non valide. Seuls les images (JPEG, PNG, WebP) et les PDF sont acceptés.', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('Fichier trop volumineux. La taille maximale est de 5 Mo.', 'error');
      return;
    }

    try {
      setIsUploadingPaymentProof(true);
      await apiUploadPaymentProof(order.id, file, file.name);
      showToast('Preuve de paiement enregistrée ✅');
      refreshOrders();
    } catch (err) {
      showToast(errorMessage(err, "La preuve de paiement n'a pas pu être envoyée."), 'error');
    } finally {
      setIsUploadingPaymentProof(false);
      if (paymentProofFileInputRef.current) paymentProofFileInputRef.current.value = '';
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-4">
      {/* Hidden file input for payment proof upload */}
      <input
        type="file"
        ref={paymentProofFileInputRef}
        onChange={(e) => currentUploadOrder && handlePaymentProofUpload(e, currentUploadOrder)}
        accept="image/*,application/pdf"
        className="hidden"
        disabled={isUploadingPaymentProof}
      />

      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
          <input 
            type="text" 
            value={search} 
            onChange={e => setSearch(e.target.value)} 
            placeholder="Rechercher par N°, client, téléphone..." 
            className="w-full pl-9 pr-4 py-3 bg-white border border-gray-200 rounded-2xl text-sm outline-none focus:ring-2 focus:ring-green-500 shadow-sm transition-all" 
          />
        </div>
        <select value={filter} onChange={e => setFilter(e.target.value as any)} className="min-w-[160px] px-4 py-3 bg-white border border-gray-200 rounded-2xl text-xs font-bold text-gray-600 outline-none focus:ring-2 focus:ring-green-500 shadow-sm">
          <option value="all">Tous les statuts</option>
          {Object.entries(statusLabels).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <ActionButton icon={RefreshCw} label="Actualiser les commandes" tone="gray" iconOnly onClick={() => refreshOrders()} className="shrink-0 border border-gray-200 bg-white" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {ordersLoading && orders.length === 0 && (
          <SkeletonGroup label="Chargement des commandes…" className="contents">
            {repeat(4, (i) => <OrderCardSkeleton key={i} />)}
          </SkeletonGroup>
        )}
        {filtered.map(order => (
          <div key={order.id} className="bg-white rounded-2xl p-5 border-2 border-gray-100 shadow-sm space-y-4 transition-all cursor-pointer hover:shadow-md" onClick={() => setSelectedOrderDetails(order)}>
            <div className="flex justify-between items-start gap-3">
              <div className="min-w-0">
                <div className="-my-2 -ml-1 flex items-center">
                  <p className="text-xs font-mono text-gray-600 font-bold truncate">{order.id}</p>
                  <CopyButton value={order.id} label="numéro de commande" size={16} />
                </div>
                <h4 className="font-bold text-gray-800 text-base truncate">{order.customerName}</h4>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                  <p className="text-xs text-gray-500">{formatPhone(order.customerPhone)} · {order.city}</p>
                  <span aria-hidden="true" className="hidden sm:inline text-gray-300">|</span>
                  <div className="flex items-center gap-1">
                    {paymentLogos[order.paymentMethod]}
                    <span className="text-[10px] font-medium text-gray-400 italic">{paymentNames[order.paymentMethod]}</span>
                    {order.paidAt ? <span className="rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-bold text-green-800">Payé</span> : null}
                  </div>
                </div>
              </div>
              <span className={`shrink-0 whitespace-nowrap px-3 py-1 rounded-full text-[10px] font-extrabold uppercase ${statusLabels[order.status].bg} ${statusLabels[order.status].color}`}>
                {statusLabels[order.status].label}
              </span>
            </div>

            <div className="bg-gray-50 rounded-xl p-3 space-y-2 border border-gray-100" onClick={e => e.stopPropagation()}>
              <div className="flex justify-between items-center">
                <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider">🛵 Assigner un livreur</label>
                {(order.status === 'en_livraison' || order.status === 'livree' || order.status === 'annulee') && (
                  <span className="text-[9px] font-black text-gray-400 uppercase flex items-center gap-1">
                    <svg className="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" /></svg>
                    Verrouillé
                  </span>
                )}
              </div>
              <select
                value={order.livreurId || ''}
                disabled={order.status === 'en_livraison' || order.status === 'livree' || order.status === 'annulee'}
                onChange={async (e) => {
                  const livreurId = e.target.value;
                  try {
                    // '' = retirer le livreur (envoyé à l'API comme livreur_id: null).
                    await updateOrder(order.id, { livreurId });
                    showToast(livreurId ? 'Livreur assigné ✅' : 'Livreur retiré ⚠️');
                  } catch (err) {
                    showToast(errorMessage(err, "Le livreur n'a pas pu être modifié."), 'error');
                  }
                }}
                className={`w-full border rounded-lg py-2 px-3 text-xs outline-none transition-all ${
                  (order.status === 'en_livraison' || order.status === 'livree' || order.status === 'annulee')
                  ? 'bg-gray-200 border-gray-300 text-gray-500 cursor-not-allowed'
                  : order.livreurId ? 'bg-green-50 border-green-200 text-green-700 font-bold' : 'bg-white border-gray-200'
                }`}
              >
                <option value="">-- Sélectionner un livreur --</option>
                {livreurs.map(l => <option key={l.id} value={l.id}>{l.name} ({l.phone})</option>)}
              </select>
            </div>

              {/* Prix à gauche, actions sur une seule ligne à droite. Pour tenir dans la carte même sur
                  mobile : WhatsApp et Supprimer en icône seule, « Preuve » seulement une fois la commande livrée
                  (le bouton de statut n'existe plus à ce stade, la place est libre). */}
              <div className="border-t border-gray-50 pt-3 flex items-center justify-between gap-2">
                 <span className="shrink-0 text-base sm:text-lg font-extrabold text-green-700 whitespace-nowrap">{fmt(order.totalPrice)} F</span>
                 <div className="flex flex-nowrap items-center justify-end gap-1.5 min-w-0">
                   {getNextStatusAction(order)}
                   <ActionButton icon={MessageCircle} label="Notifier le client sur WhatsApp" tone="whatsapp" iconOnly onClick={(e) => { e.stopPropagation(); notifyOnWhatsApp(order); }} />
                   {order.status === 'livree' && (
                     <ActionButton icon={FileText} label="Preuve" tone="blue" title="Ajouter une preuve de paiement" onClick={(e) => { e.stopPropagation(); uploadPaymentProof(order); }} />
                   )}
                   <ActionButton icon={Trash2} label={`Supprimer la commande ${order.id}`} tone="red" iconOnly onClick={async (e) => { e.stopPropagation(); if(confirm('Supprimer cette commande ?')) { await deleteOrder(order.id); showToast('Commande supprimée', 'error'); } }} />
                 </div>
              </div>
          </div>
        ))}
      </div>

      {selectedOrderDetails && (
        <Modal title="📄 Détails de la commande" onClose={() => setSelectedOrderDetails(null)} size="xl">
          <div className="space-y-6 hide-scrollbar">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-[10px] font-mono font-bold text-gray-400 uppercase">Numéro de commande</p>
                <p className="text-sm font-bold text-gray-800">{selectedOrderDetails.id}</p>
                <p className="text-[10px] text-gray-400">{fmtDate(selectedOrderDetails.createdAt)}</p>
              </div>
              <span className={`shrink-0 whitespace-nowrap px-3 py-1 rounded-full text-[10px] font-extrabold uppercase ${statusLabels[selectedOrderDetails.status].bg} ${statusLabels[selectedOrderDetails.status].color}`}>
                {statusLabels[selectedOrderDetails.status].label}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="bg-gray-50 p-3 rounded-2xl">
                <p className="text-[10px] font-bold text-gray-400 uppercase mb-1">👤 Client</p>
                <p className="text-sm font-bold text-gray-800">{selectedOrderDetails.customerName}</p>
                <p className="text-xs text-gray-500">{formatPhone(selectedOrderDetails.customerPhone)}</p>
              </div>
              <div className="bg-gray-50 p-3 rounded-2xl">
                <p className="text-[10px] font-bold text-gray-400 uppercase mb-1">📍 Livraison</p>
                <p className="text-sm font-bold text-gray-800">{selectedOrderDetails.city}</p>
                <p className="text-xs text-gray-500 truncate">{selectedOrderDetails.address}</p>
                {selectedOrderDetails.gps_lat && selectedOrderDetails.gps_lng && (
                  <a 
                    href={`https://www.google.com/maps?q=${selectedOrderDetails.gps_lat},${selectedOrderDetails.gps_lng}`} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="mt-2 flex items-center justify-center gap-1.5 py-1.5 bg-blue-500 text-white text-[10px] font-black rounded-lg hover:bg-blue-600 transition-all shadow-sm"
                  >
                    🛰️ VOIR SUR MAPS
                  </a>
                )}
              </div>
            </div>

            <div className="border border-gray-200 rounded-2xl overflow-hidden">
              <table className="w-full text-sm">
                <thead><tr className="bg-gray-50"><th className="text-left px-4 py-3 font-bold text-gray-600">Article</th><th className="text-center px-4 py-3 font-bold text-gray-600">Qté</th><th className="text-right px-4 py-3 font-bold text-gray-600">Total</th></tr></thead>
                <tbody className="divide-y divide-gray-100">
                  {selectedOrderDetails.items.map((item, i) => <tr key={i} className="bg-white"><td className="px-4 py-3 text-gray-700 font-medium">{item.name}</td><td className="px-4 py-3 text-center text-gray-600 font-bold">{item.quantity}</td><td className="px-4 py-3 text-right text-gray-800 font-bold">{fmt(item.price * item.quantity)} F</td></tr>)}
                </tbody>
                <tfoot><tr className="bg-green-50"><td className="px-4 py-3 font-bold text-green-700" colSpan={2}>Total à payer</td><td className="px-4 py-3 text-right font-black text-green-600 text-lg">{fmt(selectedOrderDetails.totalPrice)} FCFA</td></tr></tfoot>
              </table>
            </div>

            {selectedOrderDetails.status === 'livree' && (
              <DeliveryProofBadge 
                code={selectedOrderDetails.deliveryCode} 
                receivedBy={selectedOrderDetails.receivedBy} 
              />
            )}

            <div className="bg-gray-50 p-3 rounded-2xl">
              <p className="text-[10px] font-bold text-gray-400 uppercase mb-1">💳 Paiement</p>
              <div className="flex items-center gap-2">
                {paymentLogos[selectedOrderDetails.paymentMethod]}
                <span className="text-sm font-bold text-gray-800">{paymentNames[selectedOrderDetails.paymentMethod]}</span>
              </div>
              {selectedOrderDetails.paidAt ? (
                <p className="mt-1 text-xs font-semibold text-green-800">
                  Payé en ligne le {new Date(selectedOrderDetails.paidAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}
                  {selectedOrderDetails.paidVia ? ` (${paymentModeLabel(selectedOrderDetails.paidVia)})` : ''}
                </p>
              ) : selectedOrderDetails.paymentMethod === 'ngpay' ? (
                <p className="mt-1 text-xs font-semibold text-amber-800">Paiement en ligne pas encore reçu</p>
              ) : null}
            </div>

            {/* Payment Proof Section */}
            {selectedOrderDetails.paymentProofUrl && (
              <div className="bg-green-50 p-3 rounded-2xl border border-green-100">
                <p className="text-[10px] font-bold text-green-700 uppercase mb-2 flex items-center gap-1">
                  <span>✅</span> Preuve de paiement
                </p>
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => openPaymentProof(selectedOrderDetails.id)}
                    className="block w-full text-left bg-white p-3 rounded-xl border border-gray-200 hover:border-green-300 transition-all"
                  >
                    <div className="flex items-center gap-2">
                      <FileText aria-hidden="true" className="h-6 w-6 shrink-0 text-gray-500" />
                      <div className="flex-1">
                        <p className="text-sm font-medium text-gray-800 truncate">{selectedOrderDetails.paymentProofFileName}</p>
                        <p className="text-[10px] text-gray-500">
                          Téléchargé le {new Date(selectedOrderDetails.paymentProofUploadedAt || '').toLocaleString('fr-FR', {
                            day: '2-digit', month: 'short', year: 'numeric',
                            hour: '2-digit', minute: '2-digit'
                          })}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-green-700 text-xs font-bold"><ExternalLink aria-hidden="true" className="h-4 w-4" /> Ouvrir</span>
                    </div>
                  </button>
                  <button
                    onClick={async () => {
                      if (confirm('Supprimer cette preuve de paiement ?')) {
                        try {
                          await apiDeletePaymentProof(selectedOrderDetails.id);
                          showToast('Preuve de paiement supprimée');
                          refreshOrders();
                        } catch (err) {
                          showToast(errorMessage(err, "La preuve n'a pas pu être supprimée."), 'error');
                        }
                      }
                    }}
                    className="w-full min-h-11 bg-red-50 text-red-700 text-xs font-bold rounded-xl hover:bg-red-100 transition-colors flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                  >
                    <Trash2 aria-hidden="true" className="h-[18px] w-[18px]" /> Supprimer la preuve
                  </button>
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
