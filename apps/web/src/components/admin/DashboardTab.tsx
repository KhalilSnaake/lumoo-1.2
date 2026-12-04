// Onglet Dashboard — extrait de AdminPanel.tsx (un fichier par onglet, chargé à la demande).
import { useState, useEffect } from 'react';
import { useOrders, useAuth, useProducts, apiGetStats } from '@lumoo/core';
import type { DashboardStats } from '@lumoo/core';
import type { OrderStatus } from '@lumoo/core';
import { Skeleton, SkeletonGroup, repeat } from '../Skeleton';
import { statusLabels } from './shared';

export default function DashboardTab() {
  const { orders, loading: ordersLoading } = useOrders();
  const { users } = useAuth();
  const { products } = useProducts();
  const fmt = (p: number) => p.toLocaleString('fr-FR');

  // Chiffres calculés par l'API sur toutes les commandes (la liste chargée ici s'arrête aux 200
  // plus récentes). Rechargés quand la liste change ; en attendant, estimation locale.
  const [stats, setStats] = useState<DashboardStats | null>(null);
  useEffect(() => {
    let cancelled = false;
    apiGetStats().then((s) => { if (!cancelled) setStats(s); }).catch(() => { /* estimation locale */ });
    return () => { cancelled = true; };
  }, [orders]);

  const countLocal = (status: OrderStatus) => orders.filter(o => o.status === status).length;
  const count = (status: OrderStatus) => stats?.byStatus[status] ?? countLocal(status);
  const todayStr = new Date().toDateString();
  const totalOrders = stats?.totalOrders ?? orders.length;
  const totalRevenue = stats?.totalRevenue
    ?? orders.filter(o => o.status !== 'annulee').reduce((s, o) => s + o.totalPrice, 0);
  const todayRevenue = stats?.todayRevenue ?? orders
    .filter(o => o.status !== 'annulee' && new Date(o.createdAt).toDateString() === todayStr)
    .reduce((s, o) => s + o.totalPrice, 0);

  const pendingCount = count('en_attente');
  const deliveringCount = count('en_livraison');
  const completedCount = count('livree');
  const clientsCount = users.filter(u => u.role === 'client').length;
  const livreursCount = users.filter(u => u.role === 'livreur').length;
  const publishedProducts = products.filter(p => p.published !== false).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-md transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Revenus</span>
            <span className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center text-lg">💰</span>
          </div>
          <p className="text-2xl font-extrabold text-gray-900">{fmt(totalRevenue)} <span className="text-xs text-gray-400 font-bold">F</span></p>
          <p className="text-[10px] text-green-600 font-bold mt-1">+{fmt(todayRevenue)} F aujourd'hui</p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-md transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Commandes</span>
            <span className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center text-lg">📦</span>
          </div>
          <p className="text-2xl font-extrabold text-gray-900">{totalOrders}</p>
          <p className="text-[10px] text-gray-500 font-bold mt-1">{pendingCount} en attente</p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-md transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Produits</span>
            <span className="w-10 h-10 rounded-xl bg-orange-100 flex items-center justify-center text-lg">🍎</span>
          </div>
          <p className="text-2xl font-extrabold text-gray-900">{publishedProducts}</p>
          <p className="text-[10px] text-gray-500 font-bold mt-1">{products.length - publishedProducts} masqués</p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-md transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Clients</span>
            <span className="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center text-lg">👥</span>
          </div>
          <p className="text-2xl font-extrabold text-gray-900">{clientsCount}</p>
          <p className="text-[10px] text-gray-500 font-bold mt-1">{livreursCount} livreurs</p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-md transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Livraisons</span>
            <span className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center text-lg">🚚</span>
          </div>
          <p className="text-2xl font-extrabold text-gray-900">{deliveringCount}</p>
          <p className="text-[10px] text-gray-500 font-bold mt-1">{completedCount} terminées</p>
        </div>
      </div>

      {/* Progress bars & Revenue */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Order Status Breakdown */}
        <div className="lg:col-span-2 bg-white rounded-3xl p-6 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-sm font-extrabold text-gray-800">État des commandes</h3>
            <span className="text-[10px] font-bold text-gray-400">{totalOrders} total</span>
          </div>
          <div className="space-y-4">
            {[
              { label: 'En attente', value: pendingCount, color: 'bg-yellow-400', max: totalOrders || 1 },
              { label: 'Confirmée', value: count('confirmee'), color: 'bg-blue-400', max: totalOrders || 1 },
              { label: 'En préparation', value: count('en_preparation'), color: 'bg-purple-400', max: totalOrders || 1 },
              { label: 'En livraison', value: deliveringCount, color: 'bg-orange-400', max: totalOrders || 1 },
              { label: 'Livrée', value: completedCount, color: 'bg-green-400', max: totalOrders || 1 },
              { label: 'Annulée', value: count('annulee'), color: 'bg-red-400', max: totalOrders || 1 },
            ].map((item, i) => (
              <div key={i}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-bold text-gray-600">{item.label}</span>
                  <span className="font-extrabold text-gray-800">{item.value}</span>
                </div>
                <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${item.color}`}
                    style={{ width: `${Math.min(100, (item.value / item.max) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Revenue Card */}
        <div className="bg-gradient-to-br from-green-600 via-emerald-600 to-teal-700 rounded-3xl p-6 border border-green-500 shadow-lg text-white flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-bold uppercase tracking-widest opacity-80">Revenu total</span>
              <span className="text-2xl">📈</span>
            </div>
            <p className="text-4xl font-black">{fmt(totalRevenue)} <span className="text-lg opacity-80">FCFA</span></p>
            <div className="mt-3 flex items-center gap-2 text-sm">
              <span className="px-2 py-0.5 bg-white/20 rounded-full text-[10px] font-bold">Aujourd'hui</span>
              <span className="text-lg font-extrabold">+{fmt(todayRevenue)} F</span>
            </div>
          </div>
          <div className="mt-6 pt-5 border-t border-white/20">
            <div className="grid grid-cols-2 gap-3 text-center">
              <div>
                <p className="text-2xl font-black">{completedCount}</p>
                <p className="text-[10px] opacity-80 font-bold uppercase tracking-wider">Livrées</p>
              </div>
              <div>
                <p className="text-2xl font-black">{pendingCount}</p>
                <p className="text-[10px] opacity-80 font-bold uppercase tracking-wider">En attente</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Orders */}
      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-50 flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-gray-800">📋 Dernières commandes</h3>
          <span className="text-[10px] font-bold text-gray-400">Les 5 plus récentes</span>
        </div>
        <div className="divide-y divide-gray-50">
          {orders.slice(0, 5).map((order) => (
            <div key={order.id} className="px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-gray-100 flex items-center justify-center text-sm shrink-0">
                  {statusLabels[order.status].emoji}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-gray-800 truncate">{order.customerName}</p>
                  <p className="text-[10px] text-gray-400 font-mono truncate">{order.id}</p>
                </div>
              </div>
              <div className="flex items-center gap-4 shrink-0">
                <span className={`px-2.5 py-1 rounded-full text-[9px] font-extrabold ${statusLabels[order.status].bg} ${statusLabels[order.status].color}`}>
                  {statusLabels[order.status].label}
                </span>
                <span className="text-sm font-extrabold text-gray-800">{fmt(order.totalPrice)} F</span>
              </div>
            </div>
          ))}
          {ordersLoading && orders.length === 0 && (
            <SkeletonGroup label="Chargement des dernières commandes…">
              {repeat(5, (i) => (
                <div key={i} className="px-6 py-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0 flex-1">
                    <Skeleton className="w-9 h-9 rounded-xl shrink-0" />
                    <div className="flex flex-col gap-2 flex-1">
                      <Skeleton className="h-3 w-32 rounded-full" />
                      <Skeleton className="h-2.5 w-44 rounded-full" />
                    </div>
                  </div>
                  <Skeleton className="h-5 w-24 rounded-full shrink-0" />
                </div>
              ))}
            </SkeletonGroup>
          )}
          {!ordersLoading && orders.length === 0 && (
            <div className="px-6 py-12 text-center text-gray-500 text-sm">
              Aucune commande pour le moment
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
