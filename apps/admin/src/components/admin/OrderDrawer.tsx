// Fiche d'une commande, en panneau à droite de l'écran.
import { useRef, useState, type ReactNode } from 'react';
import { Ban, ExternalLink, FileText, MapPin, MessageCircle, Pencil, Phone, Trash2, Truck, Upload, X } from 'lucide-react';
import { apiDeleteOrder, apiDeletePaymentProof, apiGetPaymentProofUrl, apiUploadPaymentProof, errorMessage, formatPhone, paymentModeLabel } from '@lumoo/core';
import type { Order, OrderStatus, User } from '@lumoo/core';
import { useToast } from '../../context/ToastContext';
import { useModalDialog } from '../../hooks/useModalDialog';
import { cn } from '../../utils/cn';
import { SHOP_URL } from '../../utils/shop';
import CopyButton from '../CopyButton';
import { useConfirm, useConfirmOpen } from './console';
import { DeliveryProofBadge, nextStep, paymentLogos, paymentNames, statusFlow, statusLabels } from './shared';
import { Button, fieldClass, fmt, fmtMoney, StatusBadge } from './ui';
import OrderDeliveryForm from './livraison/OrderDeliveryForm';
import OrderSourcingPanel from './fournisseurs/OrderSourcingPanel';

const fullDate = (d: string) => new Date(d).toLocaleString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Bamako' });

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line px-5 py-5">
      <h3 className="mb-2.5 text-sm font-extrabold">{title}</h3>
      {children}
    </section>
  );
}

export default function OrderDrawer({ order, livreurs, busy, onClose, onStatus, onAssign, onChanged, onDeleted }: {
  order: Order;
  livreurs: User[];
  busy: boolean;
  onClose: () => void;
  onStatus: (status: OrderStatus) => void;
  onAssign: (livreurId: string) => void;
  onChanged: (updated?: Order | null) => void;
  onDeleted: () => void;
}) {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [editingDelivery, setEditingDelivery] = useState(false);
  const ref = useModalDialog<HTMLDivElement>(!useConfirmOpen(), onClose);

  const step = nextStep(order.status);
  const closed = order.status === 'livree' || order.status === 'annulee';
  const livreurLocked = closed || order.status === 'en_livraison';
  const stepIndex = statusFlow.indexOf(order.status);
  const phone = order.customerPhone.replace(/[^\d]/g, '');
  const whatsapp = `https://wa.me/${phone}?text=${encodeURIComponent(`Bonjour ${order.customerName}, votre commande ${order.id} sur Lumoo est passée au statut : ${statusLabels[order.status].label}. Suivez-la ici : ${SHOP_URL}`)}`;

  const uploadProof = async (file?: File) => {
    if (!file) return;
    // Contrôle rapide côté écran ; le vrai contrôle (type réel du fichier, taille) est fait par l'API.
    if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type)) {
      showToast('Format non valide : image (JPEG, PNG, WebP) ou PDF.', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('Fichier trop volumineux : 5 Mo maximum.', 'error');
      return;
    }
    setUploading(true);
    try {
      onChanged(await apiUploadPaymentProof(order.id, file, file.name));
      showToast('Preuve de paiement enregistrée.');
    } catch (err) {
      showToast(errorMessage(err, "La preuve de paiement n'a pas pu être envoyée."), 'error');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const openProof = async () => {
    // Ouvre l'onglet tout de suite (sinon le navigateur bloque la fenêtre après l'attente réseau).
    const tab = window.open('', '_blank');
    try {
      const url = await apiGetPaymentProofUrl(order.id);
      if (tab) { tab.opener = null; tab.location.href = url; } else window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      tab?.close();
      showToast(errorMessage(err, "Impossible d'ouvrir la preuve de paiement."), 'error');
    }
  };

  const deleteProof = async () => {
    if (!(await confirm({ title: 'Supprimer cette preuve de paiement ?', confirmLabel: 'Supprimer', danger: true }))) return;
    try {
      onChanged(await apiDeletePaymentProof(order.id));
      showToast('Preuve de paiement supprimée.');
    } catch (err) {
      showToast(errorMessage(err, "La preuve n'a pas pu être supprimée."), 'error');
    }
  };

  const deleteOrder = async () => {
    if (!(await confirm({ title: 'Supprimer définitivement cette commande ?', message: 'Elle disparaîtra aussi des chiffres du tableau de bord. Pour garder une trace, annulez-la plutôt.', confirmLabel: 'Supprimer', danger: true }))) return;
    try {
      await apiDeleteOrder(order.id);
      showToast('Commande supprimée.');
      onDeleted();
    } catch (err) {
      showToast(errorMessage(err, "La commande n'a pas pu être supprimée."), 'error');
    }
  };

  const contact = 'inline-flex min-h-11 items-center gap-2 rounded-xl px-3.5 text-sm font-bold transition-colors';

  return (
    <div className="fixed inset-0 z-[55] flex justify-end">
      <div aria-hidden="true" className="absolute inset-0 bg-ink/40" onClick={onClose} />
      <div ref={ref} role="dialog" aria-modal="true" aria-label={`Commande de ${order.customerName}`} tabIndex={-1} className="relative flex h-full w-full max-w-[520px] animate-slide-in flex-col bg-white shadow-drawer">
        <header className="flex items-start gap-3 px-5 pb-4 pt-5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-extrabold">{order.customerName}</h2><StatusBadge status={order.status} /></div>
            <div className="flex items-center"><span className="truncate font-mono text-xs text-ink-soft">{order.id}</span><CopyButton value={order.id} label="numéro de commande" size={16} /></div>
            <p className="-mt-1.5 text-sm text-ink-soft">{fullDate(order.createdAt)}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fermer la fiche" className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-slate-100"><X aria-hidden="true" className="h-5 w-5" /></button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {order.status !== 'annulee' && (
            <ol aria-label="Avancement" className="flex gap-1.5 px-5 pb-5">
              {statusFlow.map((s, i) => (
                <li key={s} aria-current={i === stepIndex ? 'step' : undefined} className="min-w-0 flex-1">
                  <span aria-hidden="true" className={cn('block h-1.5 rounded-full', i <= stepIndex ? 'bg-primary' : 'bg-slate-200')} />
                  <span className={cn('mt-1.5 block text-xs leading-tight', i === stepIndex ? 'font-bold text-ink' : 'text-ink-soft max-sm:sr-only')}>{statusLabels[s].label}</span>
                </li>
              ))}
            </ol>
          )}

          <Block title="Livreur">
            <select
              value={order.livreurId || ''}
              disabled={livreurLocked || busy}
              onChange={(e) => onAssign(e.target.value)}
              aria-label="Livreur de la commande"
              className={cn(fieldClass, 'w-full disabled:bg-slate-100 disabled:text-ink-soft')}
            >
              <option value="">Aucun livreur</option>
              {livreurs.filter((l) => !l.blocked || l.id === order.livreurId).map((l) => <option key={l.id} value={l.id}>{l.name} ({formatPhone(l.phone)})</option>)}
            </select>
            {order.status === 'en_livraison' && <p className="mt-1.5 text-xs text-ink-soft">Le livreur ne peut plus changer une fois la commande partie.</p>}
          </Block>

          <Block title="Client et livraison">
            <p className="text-sm">{formatPhone(order.customerPhone)}</p>
            <p className="mt-1 text-sm">{order.address}, {order.city}</p>
            {(order.deliveryDistrict || order.deliverySlot) && (
              <div className="mt-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm">
                {order.deliverySlot && <p className="flex items-center gap-2 font-bold"><Truck aria-hidden="true" className="h-4 w-4 shrink-0" />{order.deliverySlot.label}</p>}
                {order.deliveryDistrict && <p className="mt-0.5 text-ink-soft">Quartier : <span className="font-semibold text-ink">{order.deliveryDistrict}</span>{order.deliveryZone ? ` · ${order.deliveryZone}` : ''}</p>}
              </div>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={cn(contact, 'bg-[#25D366] text-ink hover:brightness-95')}><MessageCircle aria-hidden="true" className="h-[18px] w-[18px]" /> Prévenir sur WhatsApp</a>
              <a href={`tel:${order.customerPhone}`} className={cn(contact, 'border border-line hover:bg-slate-50')}><Phone aria-hidden="true" className="h-[18px] w-[18px]" /> Appeler</a>
              {order.gps_lat != null && order.gps_lng != null && (
                <a href={`https://www.google.com/maps?q=${order.gps_lat},${order.gps_lng}`} target="_blank" rel="noopener noreferrer" className={cn(contact, 'border border-line hover:bg-slate-50')}><MapPin aria-hidden="true" className="h-[18px] w-[18px]" /> Carte</a>
              )}
            </div>
          </Block>

          <Block title="Articles">
            <ul className="divide-y divide-line text-sm">
              {order.items.map((item, i) => (
                <li key={i} className="flex items-baseline gap-3 py-2.5">
                  <span className="w-9 shrink-0 font-bold tabular-nums">{fmt(item.quantity)} ×</span>
                  <span className="min-w-0 flex-1">{item.name}<span className="block text-xs text-ink-soft">{fmtMoney(item.price)}{item.unit ? ` / ${item.unit}` : ''}</span></span>
                  <span className="whitespace-nowrap font-bold tabular-nums">{fmtMoney(item.price * item.quantity)}</span>
                </li>
              ))}
            </ul>
            <p className="flex items-center justify-between px-1 pt-2.5 text-sm"><span>Articles</span><span className="font-bold tabular-nums">{fmtMoney(order.totalPrice)}</span></p>
            <p className="flex items-center justify-between gap-2 px-1 py-1 text-sm">
              <span>Livraison</span>
              <span className="flex items-center gap-1">
                <span className="font-bold tabular-nums">{order.deliveryFee > 0 ? fmtMoney(order.deliveryFee) : 'Offerte'}</span>
                {!closed && (
                  <button type="button" onClick={() => setEditingDelivery(true)} aria-label="Modifier la livraison (frais, quartier, créneau)" className="inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-xl px-2 text-sm font-bold text-primary hover:bg-primary-soft">
                    <Pencil aria-hidden="true" className="h-4 w-4" />Modifier
                  </button>
                )}
              </span>
            </p>
            <p className="mt-1 flex items-center justify-between rounded-xl bg-primary-soft px-4 py-3 font-extrabold"><span>Total à payer</span><span className="text-lg tabular-nums">{fmtMoney(order.amountDue)}</span></p>
          </Block>

          {order.status !== 'annulee' && (
            <Block title="Achat et bénéfice">
              <OrderSourcingPanel order={order} />
            </Block>
          )}

          <Block title="Paiement">
            <p className="flex items-center gap-2 text-sm font-semibold">{paymentLogos[order.paymentMethod]} {paymentNames[order.paymentMethod]}</p>
            {order.paidAt ? (
              <p className="mt-1.5 text-sm font-semibold text-success">Payé en ligne le {fullDate(order.paidAt)}{order.paidVia ? ` (${paymentModeLabel(order.paidVia)})` : ''}</p>
            ) : order.payOnline ? (
              <p className="mt-1.5 text-sm font-semibold text-amber-800">Paiement en ligne pas encore reçu</p>
            ) : null}

            {order.paymentProofUrl && (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-line p-2 pl-3">
                <FileText aria-hidden="true" className="h-5 w-5 shrink-0 text-ink-soft" />
                <span className="min-w-0 flex-1 text-sm"><span className="block truncate font-semibold">{order.paymentProofFileName || 'Preuve de paiement'}</span>{order.paymentProofUploadedAt && <span className="text-xs text-ink-soft">Ajoutée le {fullDate(order.paymentProofUploadedAt)}</span>}</span>
                <button type="button" onClick={() => void openProof()} aria-label="Ouvrir la preuve de paiement" title="Ouvrir" className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl hover:bg-slate-100"><ExternalLink aria-hidden="true" className="h-[18px] w-[18px]" /></button>
                <button type="button" onClick={() => void deleteProof()} aria-label="Supprimer la preuve de paiement" title="Supprimer" className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-error hover:bg-red-50"><Trash2 aria-hidden="true" className="h-[18px] w-[18px]" /></button>
              </div>
            )}
            {order.status === 'livree' && (
              <>
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={(e) => void uploadProof(e.target.files?.[0])} />
                <Button icon={Upload} disabled={uploading} onClick={() => fileRef.current?.click()} className="mt-3">{uploading ? 'Envoi…' : order.paymentProofUrl ? 'Remplacer la preuve' : 'Ajouter une preuve de paiement'}</Button>
              </>
            )}
          </Block>

          {order.status === 'livree' && <Block title="Remise au client"><DeliveryProofBadge code={order.deliveryCode} receivedBy={order.receivedBy} /></Block>}

          <div className="flex flex-wrap gap-2 border-t border-line px-5 py-5">
            {!closed && <Button icon={Ban} disabled={busy} onClick={() => onStatus('annulee')} className="text-error">Annuler la commande</Button>}
            <Button icon={Trash2} onClick={() => void deleteOrder()} className="text-error">Supprimer</Button>
          </div>
        </div>

        {editingDelivery && (
          <OrderDeliveryForm order={order} onClose={() => setEditingDelivery(false)} onSaved={(updated) => { setEditingDelivery(false); onChanged(updated); }} />
        )}

        {step && (
          <footer className="border-t border-line p-4">
            <Button variant="primary" disabled={busy} onClick={() => onStatus(step.status)} className="min-h-12 w-full text-base">{step.label}</Button>
            {step.status === 'en_livraison' && !order.livreurId && <p className="mt-2 text-center text-sm text-ink-soft">Choisissez d'abord un livreur.</p>}
          </footer>
        )}
      </div>
    </div>
  );
}
