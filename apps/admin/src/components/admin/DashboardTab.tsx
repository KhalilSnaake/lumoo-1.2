// Tableau de bord : assemble les sections. Calculs dans dashboard/series.ts, chargement dans dashboard/useDashboardData.ts.
import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import { useAuth, useOrders, useProducts } from '@lumoo/core';
import { useContactMessages } from '../../context/ContactMessagesContext';
import { cn } from '../../utils/cn';
import { lazyWithReload } from '../../utils/lazy';
import { Skeleton } from '../Skeleton';
import { useConsole } from './console';
import DashboardSkeleton from './dashboard/DashboardSkeleton';
import DateRangePicker from './dashboard/DateRangePicker';
import KpiCards from './dashboard/KpiCards';
import OperationalAlerts, { type AlertCounts } from './dashboard/OperationalAlerts';
import OrderStatusChart from './dashboard/OrderStatusChart';
import { rangeOf, type Period } from './dashboard/periods';
import RecentOrders from './dashboard/RecentOrders';
import SalesChart from './dashboard/SalesChart';
import SectionBoundary from './dashboard/SectionBoundary';
import { newClientsSeries } from './dashboard/series';
import { useDashboardData } from './dashboard/useDashboardData';
import { needsCourier } from './shared';
import { Button, EmptyState, Page, PageHeader, Panel } from './ui';
import { useOrderActions } from './useOrderActions';

const DashboardExtras = lazyWithReload(() => import('./dashboard/DashboardExtras'));
/** Au-delà, la liste des comptes est incomplète (une page de l'API) : pas de courbe des inscriptions. */
const USERS_PAGE = 500;

export default function DashboardTab() {
  const { users } = useAuth();
  const { orders, loading: ordersLoading, refreshOrders } = useOrders();
  const { products } = useProducts();
  const { unreadCount } = useContactMessages();
  const { navigate, stats, refreshStats } = useConsole();

  const [{ period, range }, setSelection] = useState(() => ({ period: '30d' as Period, range: rangeOf('30d') }));
  // `stats` est relu chaque minute : nouvelle commande ou changement de statut → chiffres à jour.
  const { data, loading, error, reload } = useDashboardData(range, stats ? JSON.stringify(stats.byStatus) : '');
  const { openOrder, drawer } = useOrderActions(reload);
  /** Les chiffres affichés sont encore ceux de l'ancienne période. */
  const outdated = loading && data !== null && data.range !== range;

  const newClients = useMemo(
    () => (data && data.unit !== 'hour' && users.length < USERS_PAGE ? newClientsSeries(users, data.report.byDay, data.unit) : []),
    [data, users],
  );

  const refresh = () => {
    // Un onglet resté ouvert la nuit doit passer au jour suivant.
    if (period === 'custom') reload();
    else setSelection({ period, range: rangeOf(period) });
    refreshStats();
    refreshOrders();
  };

  const toConfirm = orders.filter((o) => o.status === 'en_attente');
  const withoutCourier = orders.filter(needsCourier);
  const counts: AlertCounts = {
    toConfirm: data?.report.waiting.toConfirm ?? stats?.byStatus.en_attente ?? 0,
    withoutCourier: data?.report.waiting.withoutCourier ?? withoutCourier.length,
    soldOut: products.filter((p) => p.published !== false && p.inStock === false).length,
    unreadMessages: unreadCount,
  };

  const openAlert = (key: keyof AlertCounts) => {
    // Une seule commande concernée : on ouvre directement sa fiche.
    if (key === 'toConfirm') {
      if (counts.toConfirm === 1 && toConfirm.length === 1) openOrder(toConfirm[0]);
      else navigate('commandes', { status: 'en_attente' });
    } else if (key === 'withoutCourier') {
      if (counts.withoutCourier === 1 && withoutCourier.length === 1) openOrder(withoutCourier[0]);
      else navigate('commandes', { withoutLivreur: true });
    } else if (key === 'soldOut') navigate('produits', { soldOut: true });
    else navigate('messages');
  };

  return (
    <Page>
      <PageHeader
        title="Tableau de bord"
        description="Suivez vos ventes, vos commandes et vos livraisons."
        actions={
          <>
            <DateRangePicker period={period} range={range} onChange={(p, r) => setSelection({ period: p, range: r })} />
            <button
              type="button"
              onClick={refresh}
              disabled={loading}
              aria-label="Actualiser"
              title="Actualiser"
              className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-line bg-white text-ink shadow-soft transition-colors duration-200 hover:border-slate-300 disabled:cursor-wait"
            >
              <RefreshCw aria-hidden="true" className={cn('h-[18px] w-[18px]', loading && 'animate-spin')} strokeWidth={1.8} />
            </button>
          </>
        }
      />

      <OperationalAlerts counts={counts} onOpen={openAlert} />

      {error && data && (
        <p role="alert" className="flex flex-wrap items-center justify-between gap-x-4 rounded-xl border border-red-200 bg-red-50 px-4 py-1.5 text-sm text-error">
          <span className="font-semibold">Actualisation impossible. Les chiffres affichés sont les derniers reçus.</span>
          <button type="button" onClick={reload} className="min-h-11 cursor-pointer font-bold underline underline-offset-2">Réessayer</button>
        </p>
      )}

      {data ? (
        <div aria-busy={loading} className={cn('space-y-5 transition-opacity duration-200', outdated && 'opacity-60')}>
          <SectionBoundary>
            <KpiCards totals={data.report.totals} previous={data.report.previous} points={data.points} newClients={newClients} />
          </SectionBoundary>
          <div className="grid gap-5 xl:grid-cols-[minmax(0,66fr)_minmax(0,34fr)]">
            <SectionBoundary><SalesChart points={data.points} /></SectionBoundary>
            <SectionBoundary>
              <OrderStatusChart byStatus={data.report.byStatus} totals={data.report.totals} onSelect={(status) => navigate('commandes', { status })} />
            </SectionBoundary>
          </div>
        </div>
      ) : error ? (
        <Panel><EmptyState icon={WifiOff} title="Chiffres indisponibles" message={error} action={<Button onClick={reload}>Réessayer</Button>} /></Panel>
      ) : <DashboardSkeleton />}

      <SectionBoundary>
        <RecentOrders
          orders={orders}
          loading={ordersLoading}
          failed={(stats?.totalOrders ?? 0) > 0}
          onRetry={refreshOrders}
          onOpen={openOrder}
          onSeeAll={() => navigate('commandes')}
        />
      </SectionBoundary>

      {data && (
        <WhenNear>
          <SectionBoundary>
            <Suspense fallback={<Skeleton className="h-72 rounded-2xl" />}><DashboardExtras report={data.report} /></Suspense>
          </SectionBoundary>
        </WhenNear>
      )}

      {drawer}
    </Page>
  );
}

/** N'affiche (et ne télécharge) son contenu que lorsqu'on s'en approche en défilant. */
function WhenNear({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setNear(true);
      observer.disconnect();
    }, { rootMargin: '300px' });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return <div ref={ref} className={near ? undefined : 'min-h-72'}>{near && children}</div>;
}
