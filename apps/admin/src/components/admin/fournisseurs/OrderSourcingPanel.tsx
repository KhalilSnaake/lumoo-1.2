// Bloc « Achat et bénéfice » de la fiche commande : où acheter chaque article, et ce que la commande rapporte.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, MessageCircle, Pencil, RefreshCw, Sparkles, Store } from 'lucide-react';
import { apiGetOrderSourcing, apiSaveOrderSourcing, errorMessage } from '@lumoo/core';
import type { Order, OrderSourcing, SourcingFigures, SourcingPlan, SourcingSupplier } from '@lumoo/core';
import { cn } from '../../../utils/cn';
import { useToast } from '../../../context/ToastContext';
import { useConsole } from '../console';
import { Skeleton } from '../../Skeleton';
import { Button, fieldClass, fmt, fmtMoney } from '../ui';
import { DISTANCE_SOURCE, supplierWhatsAppUrl } from './shared';

const PLAN_TITLES: Record<SourcingPlan['key'], string> = {
  balanced: 'Meilleur choix',
  cheapest: 'Le moins cher',
  simplest: 'Le moins d’arrêts',
};
const TAG_LABELS: Record<SourcingPlan['key'], string> = {
  balanced: 'meilleur choix',
  cheapest: 'le moins cher',
  simplest: 'le moins d’arrêts',
};

export default function OrderSourcingPanel({ order }: { order: Order }) {
  const { showToast } = useToast();
  const { navigate } = useConsole();
  const [data, setData] = useState<OrderSourcing | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPlans, setShowPlans] = useState(false);
  const [manual, setManual] = useState<Record<number, string> | null>(null);

  // Rechargé si les articles de la commande changent (modification par l'admin).
  const itemsKey = order.items.map((i) => `${i.productId}:${i.quantity}`).join(',');
  const load = useCallback(async () => {
    setError('');
    try {
      const d = await apiGetOrderSourcing(order.id);
      setData(d);
      setShowPlans(d.current.assigned_count === 0);
    } catch (err) {
      setError(errorMessage(err, 'Les suggestions d’achat ne peuvent pas être chargées.'));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order.id, itemsKey]);
  useEffect(() => { void load(); }, [load]);

  const suppliers = useMemo(() => new Map((data?.suppliers ?? []).map((s) => [s.id, s])), [data]);
  const lineById = useMemo(() => new Map((data?.lines ?? []).map((l) => [l.item_id, l])), [data]);

  const save = async (lines: { item_id: number; supplier_id: number | null }[], success: string) => {
    setBusy(true);
    try {
      const d = await apiSaveOrderSourcing(order.id, lines);
      setData(d);
      setShowPlans(false);
      setManual(null);
      showToast(success);
    } catch (err) {
      showToast(errorMessage(err, 'Les fournisseurs n’ont pas pu être enregistrés.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  if (error) {
    return (
      <p role="alert" className="flex flex-wrap items-center gap-2 text-sm font-semibold text-error">
        {error}
        <Button icon={RefreshCw} onClick={() => void load()}>Réessayer</Button>
      </p>
    );
  }
  if (!data) return <Skeleton className="h-32 rounded-xl" />;

  const noOffers = data.lines.every((l) => l.offers.length === 0);
  if (noOffers) {
    return (
      <div className="rounded-xl border border-dashed border-line p-4 text-sm">
        <p className="font-semibold text-ink">Aucun fournisseur n'a de prix pour ces articles.</p>
        <p className="mt-1 text-ink-soft">Ajoutez vos fournisseurs et leurs prix d'achat : la console proposera où acheter pour gagner le plus.</p>
        <Button icon={Store} className="mt-3" onClick={() => navigate('fournisseurs')}>Ouvrir Fournisseurs</Button>
      </div>
    );
  }

  const missingNames = data.missing.map((id) => lineById.get(id)?.name).filter(Boolean);
  const assigned = data.current.assigned_count > 0;

  // Fournisseurs retenus, regroupés (pour la liste d'achat et WhatsApp).
  const currentGroups = groupBy(data.lines.filter((l) => l.supplier_id != null), (l) => l.supplier_id as number);

  return (
    <div className="space-y-3">
      {missingNames.length > 0 && (
        <p role="status" className="flex items-start gap-2 rounded-xl border border-amber-300 bg-warning-light px-3 py-2.5 text-sm font-semibold text-amber-900">
          <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Aucun fournisseur disponible pour : {missingNames.join(', ')}.</span>
        </p>
      )}

      {assigned && !showPlans && !manual && (
        <>
          <Figures figures={data.current} deliveryFee={data.delivery_fee} title="Fournisseurs retenus" />
          <ul className="space-y-2">
            {[...currentGroups.entries()].map(([sid, lines]) => {
              const s = suppliers.get(sid);
              const total = lines.reduce((sum, l) => sum + (l.purchase_price ?? 0) * l.quantity, 0);
              const message = s ? buyMessage(s, order.id, lines.map((l) => ({ name: l.name, unit: l.unit, quantity: l.quantity, price: l.purchase_price ?? 0 }))) : '';
              const wa = s ? supplierWhatsAppUrl(s.phone, message) : null;
              return (
                <li key={sid} className="rounded-xl border border-line p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <SupplierTitle supplier={s} />
                    {wa ? (
                      <a href={wa} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#25D366] px-3 text-sm font-bold text-[#06371b] transition-colors duration-150 hover:bg-[#1ebe5b]">
                        <MessageCircle aria-hidden="true" className="h-4 w-4" />Envoyer la liste
                      </a>
                    ) : (
                      <span className="text-xs text-ink-soft">Pas de numéro WhatsApp</span>
                    )}
                  </div>
                  <ul className="mt-2 space-y-1 text-sm">
                    {lines.map((l) => (
                      <li key={l.item_id} className="flex justify-between gap-3">
                        <span>{fmt(l.quantity)} × {l.name}</span>
                        <span className="tabular-nums text-ink-soft">{fmtMoney((l.purchase_price ?? 0) * l.quantity)}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1.5 flex justify-between border-t border-line pt-1.5 text-sm font-bold"><span>À payer au fournisseur</span><span className="tabular-nums">{fmtMoney(total)}</span></p>
                </li>
              );
            })}
          </ul>
          {!data.current.complete && <p className="text-sm font-semibold text-amber-800">Certains articles n'ont pas encore de fournisseur.</p>}
          <div className="flex flex-wrap gap-2">
            <Button icon={Sparkles} onClick={() => setShowPlans(true)}>Voir les suggestions</Button>
            <Button icon={Pencil} onClick={() => setManual(initialManual(data))}>Choisir à la main</Button>
          </div>
        </>
      )}

      {showPlans && !manual && (
        <>
          <p className="text-sm text-ink-soft">
            Suggestions selon l'adresse du client : prix d'achat, trajet du livreur et nombre d'arrêts.
          </p>
          {data.plans.map((plan) => (
            <PlanCard
              key={plan.key}
              plan={plan}
              suppliers={suppliers}
              lineName={(id) => lineById.get(id)?.name ?? ''}
              lineQty={(id) => lineById.get(id)?.quantity ?? 0}
              deliveryFee={data.delivery_fee}
              busy={busy}
              onApply={() => void save(plan.assignments.map((a) => ({ item_id: a.item_id, supplier_id: a.supplier_id })), `Plan « ${PLAN_TITLES[plan.key]} » appliqué. Les prix d'achat sont figés.`)}
            />
          ))}
          <div className="flex flex-wrap gap-2">
            <Button icon={Pencil} onClick={() => setManual(initialManual(data))}>Choisir à la main</Button>
            {assigned && <Button onClick={() => setShowPlans(false)}>Retour aux fournisseurs retenus</Button>}
          </div>
        </>
      )}

      {manual && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save(data.lines.map((l) => ({ item_id: l.item_id, supplier_id: manual[l.item_id] ? Number(manual[l.item_id]) : null })), 'Fournisseurs enregistrés.');
          }}
          className="space-y-2"
        >
          {data.lines.map((l) => (
            <div key={l.item_id}>
              <label htmlFor={`src-${l.item_id}`} className="mb-1 block text-sm font-semibold text-ink">{fmt(l.quantity)} × {l.name}</label>
              <select
                id={`src-${l.item_id}`}
                value={manual[l.item_id] ?? ''}
                onChange={(e) => setManual((m) => ({ ...(m ?? {}), [l.item_id]: e.target.value }))}
                className={cn(fieldClass, 'min-h-11 cursor-pointer')}
              >
                <option value="">Pas encore choisi</option>
                {l.offers.map((o) => {
                  const s = suppliers.get(o.supplier_id);
                  return (
                    <option key={o.supplier_id} value={o.supplier_id}>
                      {s?.name ?? `Fournisseur ${o.supplier_id}`} — {fmtMoney(o.purchase_price)}{s ? ` · ${fmt(s.distance_km)} km` : ''}{o.is_available ? '' : ' (rupture)'}
                    </option>
                  );
                })}
              </select>
            </div>
          ))}
          <div className="flex flex-wrap gap-2 pt-1">
            <Button type="submit" variant="primary" icon={Check} disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</Button>
            <Button onClick={() => setManual(null)}>Annuler</Button>
          </div>
        </form>
      )}
    </div>
  );
}

function PlanCard({ plan, suppliers, lineName, lineQty, deliveryFee, busy, onApply }: {
  plan: SourcingPlan;
  suppliers: Map<number, SourcingSupplier>;
  lineName: (id: number) => string;
  lineQty: (id: number) => number;
  deliveryFee: number;
  busy: boolean;
  onApply: () => void;
}) {
  const recommended = plan.tags.includes('balanced');
  const extraTags = plan.tags.filter((t) => t !== plan.key).map((t) => TAG_LABELS[t]);
  return (
    <section className={cn('rounded-xl border-2 p-3', recommended ? 'border-primary bg-primary-soft/40' : 'border-line')}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-extrabold text-ink">
          {PLAN_TITLES[plan.key]}
          {extraTags.length > 0 && <span className="ml-1.5 text-sm font-semibold text-ink-soft">(aussi {extraTags.join(' et ')})</span>}
        </h4>
        {recommended && <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-bold text-white">Conseillé</span>}
      </div>
      <ul className="mt-2 space-y-1.5 text-sm">
        {plan.groups.map((g) => (
          <li key={g.supplier_id}>
            <SupplierTitle supplier={suppliers.get(g.supplier_id)} compact />
            <span className="block pl-0.5 text-ink-soft">{g.item_ids.map((id) => `${fmt(lineQty(id))} × ${lineName(id)}`).join(', ')}</span>
          </li>
        ))}
      </ul>
      <Figures figures={plan} deliveryFee={deliveryFee} className="mt-2" />
      <Button variant={recommended ? 'primary' : 'secondary'} icon={Check} disabled={busy} onClick={onApply} className="mt-2 w-full">Choisir ce plan</Button>
    </section>
  );
}

function SupplierTitle({ supplier, compact = false }: { supplier: SourcingSupplier | undefined; compact?: boolean }) {
  if (!supplier) return <span className="font-bold">Fournisseur supprimé</span>;
  return (
    <span className={cn('block', compact ? 'text-sm' : '')}>
      <span className="font-bold text-ink">{supplier.name}</span>
      {!supplier.is_active && <span className="ml-1.5 text-xs font-bold text-ink-soft">(désactivé)</span>}
      <span className="block text-xs text-ink-soft">
        {[supplier.district, `${fmt(supplier.distance_km)} km du client (${DISTANCE_SOURCE[supplier.distance_source]})`].filter(Boolean).join(' · ')}
      </span>
    </span>
  );
}

function Figures({ figures, deliveryFee, title, className }: { figures: SourcingFigures; deliveryFee: number; title?: string; className?: string }) {
  const row = 'flex justify-between gap-3';
  return (
    <div className={cn('rounded-xl bg-slate-50 px-3 py-2.5 text-sm', className)}>
      {title && <p className="mb-1 font-extrabold text-ink">{title}</p>}
      <p className={row}><span className="text-ink-soft">Achats</span><span className="shrink-0 whitespace-nowrap tabular-nums">{fmtMoney(figures.purchase_total)}</span></p>
      <p className={row}>
        <span className="text-ink-soft">Marge sur les articles</span>
        <span className={cn('shrink-0 whitespace-nowrap tabular-nums font-semibold', figures.margin < 0 && 'text-error')}>
          {fmtMoney(figures.margin)}{figures.margin_rate != null ? ` (${fmt(figures.margin_rate)} %)` : ''}
        </span>
      </p>
      {deliveryFee > 0 && <p className={row}><span className="text-ink-soft">Frais de livraison payés</span><span className="shrink-0 whitespace-nowrap tabular-nums">+ {fmtMoney(deliveryFee)}</span></p>}
      <p className={row}>
        <span className="text-ink-soft">Course estimée ({figures.stops} arrêt{figures.stops > 1 ? 's' : ''}, {fmt(figures.distance_km)} km)</span>
        <span className="shrink-0 whitespace-nowrap tabular-nums">− {fmtMoney(figures.route_cost)}</span>
      </p>
      <p className={cn(row, 'mt-1 border-t border-line pt-1.5 font-extrabold')}>
        <span>Bénéfice estimé</span>
        <span className={cn('shrink-0 whitespace-nowrap tabular-nums', figures.net_margin < 0 ? 'text-error' : 'text-primary')}>{fmtMoney(figures.net_margin)}</span>
      </p>
    </div>
  );
}

function groupBy<T>(list: T[], key: (item: T) => number): Map<number, T[]> {
  const map = new Map<number, T[]>();
  for (const item of list) map.set(key(item), [...(map.get(key(item)) ?? []), item]);
  return map;
}

function initialManual(data: OrderSourcing): Record<number, string> {
  return Object.fromEntries(data.lines.map((l) => [l.item_id, l.supplier_id != null ? String(l.supplier_id) : '']));
}

/** Message WhatsApp au fournisseur : la liste à préparer et le montant convenu. */
function buyMessage(s: SourcingSupplier, orderId: string, lines: { name: string; unit: string; quantity: number; price: number }[]): string {
  const total = lines.reduce((sum, l) => sum + l.price * l.quantity, 0);
  const list = lines.map((l) => `- ${l.name} × ${l.quantity}${l.unit ? ` ${l.unit}` : ''} (${fmtMoney(l.price)} l'unité)`).join('\n');
  return `Bonjour ${s.contact_name || s.name}, ici Lumoo.\n\nCommande ${orderId} à préparer :\n${list}\n\nTotal : ${fmtMoney(total)}\nNotre livreur passe la récupérer. Merci de confirmer que tout est disponible.`;
}
