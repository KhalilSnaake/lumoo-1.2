// Commandes : tableau paginé, cherché et filtré par l'API sur tout l'historique + fiche détaillée.
import { useCallback, useEffect, useRef, useState } from 'react';
import { PackageSearch, RefreshCw, WifiOff } from 'lucide-react';
import { apiGetAdminOrdersPage, errorMessage, formatPhone } from '@lumoo/core';
import type { Order, OrderStatus } from '@lumoo/core';
import { cn } from '../../utils/cn';
import { Skeleton, SkeletonGroup, repeat } from '../Skeleton';
import { useConsole, type TabParams } from './console';
import { nextStep, paymentLogos, paymentNames, statusFlow, statusLabels } from './shared';
import { Button, EmptyState, fieldClass, FilterTabs, fmtDateTime, fmtMoney, isoDay, Page, PageHeader, Pagination, SearchField, StatusBadge, tdClass, thClass } from './ui';
import { useOrderActions } from './useOrderActions';

const PAGE_SIZE = 20;
type Filter = OrderStatus | 'all' | 'sans_livreur';

export default function CommandesTab({ params }: { params: TabParams }) {
  const { stats, refreshStats } = useConsole();

  const [filter, setFilter] = useState<Filter>(params.withoutLivreur ? 'sans_livreur' : params.status ?? 'all');
  const [search, setSearch] = useState(params.search ?? '');
  const [query, setQuery] = useState(search);
  const [livreurId, setLivreurId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [slotDate, setSlotDate] = useState(params.slotDate ?? '');
  const [page, setPage] = useState(1);

  const [result, setResult] = useState<{ orders: Order[]; total: number; pageCount: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // La recherche part 350 ms après la dernière touche.
  useEffect(() => {
    if (search === query) return;
    const timer = setTimeout(() => { setQuery(search); setPage(1); }, 350);
    return () => clearTimeout(timer);
  }, [search, query]);

  const lastRequest = useRef(0);
  const load = useCallback(async () => {
    const request = ++lastRequest.current;
    setLoading(true);
    setError('');
    // Un numéro tapé avec des espaces est enregistré sans espace.
    const term = /^[+\d\s.-]+$/.test(query) ? query.replace(/[\s.-]/g, '') : query;
    try {
      const res = await apiGetAdminOrdersPage({
        page,
        perPage: PAGE_SIZE,
        search: term,
        status: filter === 'all' || filter === 'sans_livreur' ? undefined : filter,
        withoutLivreur: filter === 'sans_livreur',
        livreurId,
        from,
        to,
        slotDate,
      });
      if (request !== lastRequest.current) return; // une demande plus récente est partie
      if (res.orders.length === 0 && page > 1) { setPage(Math.max(1, res.pageCount)); return; }
      setResult(res);
    } catch (err) {
      if (request === lastRequest.current) setError(errorMessage(err, 'Les commandes ne peuvent pas être chargées.'));
    } finally {
      if (request === lastRequest.current) setLoading(false);
    }
  }, [page, query, filter, livreurId, from, to, slotDate]);

  const totalOrders = stats?.totalOrders;
  useEffect(() => { void load(); }, [load, totalOrders]);

  const { livreurs, busyId, openOrder, changeStatus, drawer } = useOrderActions(() => void load());

  const changeFilter = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };
  const hasFilters = filter !== 'all' || query || livreurId || from || to || slotDate;
  const reset = () => { setFilter('all'); setSearch(''); setQuery(''); setLivreurId(''); setFrom(''); setTo(''); setSlotDate(''); setPage(1); };
  const livreurName = (o: Order) => livreurs.find((l) => l.id === o.livreurId)?.name;

  const nextButton = (o: Order) => {
    const step = nextStep(o.status);
    if (!step) return null;
    return (
      <button
        type="button"
        disabled={busyId === o.id}
        onClick={(e) => { e.stopPropagation(); void changeStatus(o, step.status); }}
        className="min-h-11 shrink-0 cursor-pointer whitespace-nowrap rounded-xl bg-primary px-3.5 text-sm font-bold text-white transition-colors hover:bg-primary-hover disabled:opacity-50"
      >
        {step.label}
      </button>
    );
  };

  return (
    <Page>
      <PageHeader
        title="Commandes"
        count={result?.total}
        description="Confirmez, confiez à un livreur et suivez chaque commande jusqu'à la livraison."
        actions={<Button icon={RefreshCw} onClick={() => { void load(); refreshStats(); }} disabled={loading}>Actualiser</Button>}
      />

      <section className="overflow-hidden rounded-2xl border border-line bg-white">
        <div className="border-b border-line px-1">
          <FilterTabs<Filter>
            label="Statut"
            value={filter}
            onChange={changeFilter(setFilter)}
            options={[
              { value: 'all', label: 'Toutes', count: stats?.totalOrders },
              ...([...statusFlow, 'annulee'] as OrderStatus[]).map((s) => ({ value: s, label: statusLabels[s].label, count: stats?.byStatus[s] })),
              { value: 'sans_livreur', label: 'Sans livreur' },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3 text-sm">
          <SearchField value={search} onChange={setSearch} placeholder="N° de commande, client, téléphone" className="min-w-[220px] flex-1" />
          <select value={livreurId} onChange={(e) => changeFilter(setLivreurId)(e.target.value)} aria-label="Livreur" className={cn(fieldClass, 'max-w-full')}>
            <option value="">Tous les livreurs</option>
            {livreurs.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
          <label className="flex items-center gap-2 text-ink-soft">Du <input type="date" value={from} max={to || isoDay(new Date())} onChange={(e) => changeFilter(setFrom)(e.target.value)} className={fieldClass} /></label>
          <label className="flex items-center gap-2 text-ink-soft">au <input type="date" value={to} min={from} max={isoDay(new Date())} onChange={(e) => changeFilter(setTo)(e.target.value)} className={fieldClass} /></label>
          <label className="flex items-center gap-2 text-ink-soft">À livrer le <input type="date" value={slotDate} onChange={(e) => changeFilter(setSlotDate)(e.target.value)} className={fieldClass} /></label>
          {hasFilters && <button type="button" onClick={reset} className="min-h-11 cursor-pointer px-2 font-bold text-primary hover:underline">Effacer les filtres</button>}
        </div>

        {error ? (
          <EmptyState icon={WifiOff} title="Commandes indisponibles" message={error} action={<Button onClick={() => void load()}>Réessayer</Button>} />
        ) : !result ? (
          <SkeletonGroup label="Chargement des commandes…" className="space-y-3 p-4">{repeat(8, (i) => <Skeleton key={i} className="h-12 rounded-xl" />)}</SkeletonGroup>
        ) : result.orders.length === 0 ? (
          <EmptyState icon={PackageSearch} title={hasFilters ? 'Aucune commande ne correspond' : 'Aucune commande pour le moment'} message={hasFilters ? 'Essayez une autre recherche ou un autre filtre.' : 'Les nouvelles commandes apparaîtront ici.'} action={hasFilters ? <Button onClick={reset}>Effacer les filtres</Button> : undefined} />
        ) : (
          <div aria-busy={loading} className={cn('transition-opacity duration-150', loading && 'opacity-60')}>
            {/* Ordinateur : tableau */}
            <table className="hidden w-full text-sm xl:table">
              <thead className="border-b border-line bg-slate-50">
                <tr>
                  <th className={thClass}>Client</th>
                  <th className={thClass}>Commande</th>
                  <th className={cn(thClass, 'hidden min-[1400px]:table-cell')}>Livraison</th>
                  <th className={thClass}>Livreur</th>
                  <th className={cn(thClass, 'text-right')}>Total</th>
                  <th className={thClass}>Statut</th>
                  <th className={thClass}><span className="sr-only">Action</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {result.orders.map((o) => (
                  <tr key={o.id} onClick={() => openOrder(o)} className="cursor-pointer transition-colors hover:bg-slate-50">
                    <td className={tdClass}>
                      <button type="button" onClick={(e) => { e.stopPropagation(); openOrder(o); }} aria-label={`Ouvrir la commande de ${o.customerName}`} className="block max-w-[190px] cursor-pointer truncate text-left font-bold hover:underline">{o.customerName}</button>
                      <span className="whitespace-nowrap text-xs text-ink-soft">{formatPhone(o.customerPhone)}</span>
                    </td>
                    <td className={tdClass}>
                      <span className="block whitespace-nowrap font-mono text-xs">{o.id}</span>
                      <span className="whitespace-nowrap text-xs text-ink-soft">{fmtDateTime(o.createdAt)}</span>
                    </td>
                    <td className={cn(tdClass, 'hidden min-[1400px]:table-cell')}>
                      {o.deliverySlot && <span className="block max-w-[180px] truncate font-bold">{o.deliverySlot.label}</span>}
                      <span className="block max-w-[180px] truncate">{o.deliveryDistrict || o.city}</span>
                      <span className="block max-w-[180px] truncate text-xs text-ink-soft">{o.address}</span>
                    </td>
                    <td className={cn(tdClass, !o.livreurId && 'text-ink-soft')}><span className="block max-w-[130px] truncate">{livreurName(o) ?? (o.livreurId ? 'Livreur' : 'Non assigné')}</span></td>
                    <td className={cn(tdClass, 'text-right')}>
                      <span className="block whitespace-nowrap font-extrabold tabular-nums">{fmtMoney(o.amountDue)}</span>
                      {o.deliveryFee > 0 && <span className="block whitespace-nowrap text-xs text-ink-soft">dont livraison {fmtMoney(o.deliveryFee)}</span>}
                      <span title={paymentNames[o.paymentMethod]} className="inline-flex items-center gap-1 text-xs text-ink-soft">{paymentLogos[o.paymentMethod]}{o.paidAt && <span className="font-bold text-success">Payée</span>}</span>
                    </td>
                    <td className={tdClass}><StatusBadge status={o.status} /></td>
                    <td className={cn(tdClass, 'text-right')}>{nextButton(o)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Téléphone et tablette : fiches */}
            <ul className="divide-y divide-line xl:hidden">
              {result.orders.map((o) => (
                <li key={o.id} className="space-y-3 p-4">
                  <button type="button" onClick={() => openOrder(o)} className="block w-full cursor-pointer text-left">
                    <span className="flex items-start justify-between gap-3">
                      <span className="min-w-0"><span className="block truncate font-bold">{o.customerName}</span><span className="block text-sm text-ink-soft">{formatPhone(o.customerPhone)}</span></span>
                      <StatusBadge status={o.status} />
                    </span>
                    <span className="mt-1.5 block truncate text-sm text-ink-soft">{fmtDateTime(o.createdAt)} · {o.deliveryDistrict || o.city} · {livreurName(o) ?? 'sans livreur'}</span>
                    {o.deliverySlot && <span className="mt-0.5 block truncate text-sm font-bold text-ink">Livraison : {o.deliverySlot.label}</span>}
                  </button>
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-2 text-base font-extrabold tabular-nums">{fmtMoney(o.amountDue)} {paymentLogos[o.paymentMethod]}</span>
                    {nextButton(o) ?? <Button onClick={() => openOrder(o)}>Détails</Button>}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
        {result && !error && <Pagination page={page} pageCount={result.pageCount} total={result.total} pageSize={PAGE_SIZE} itemLabel={result.total > 1 ? 'commandes' : 'commande'} onChange={setPage} />}
      </section>

      {drawer}
    </Page>
  );
}
