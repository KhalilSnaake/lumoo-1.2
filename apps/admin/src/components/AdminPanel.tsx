import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, ChevronDown, CloudOff, LogOut, Menu, PanelLeftClose, PanelLeftOpen, RefreshCw, Store, UserRound, WifiOff } from 'lucide-react';
import { apiGetStats, useApiStatus, useAuth, useNotifications, useOrders } from '@lumoo/core';
import type { ApiStatus } from '@lumoo/core';
import type { DashboardStats } from '@lumoo/core';
import { useContactMessages } from '../context/ContactMessagesContext';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { cn } from '../utils/cn';
import { lazyWithReload } from '../utils/lazy';
import { SHOP_URL } from '../utils/shop';
import { ConfirmProvider, ConsoleContext, type TabParams } from './admin/console';
import GlobalSearch from './admin/GlobalSearch';
import { needsCourier, tabLabels, type Tab } from './admin/shared';
import Sidebar from './admin/Sidebar';
import { Avatar, Page } from './admin/ui';
import NotificationMenu from './NotificationMenu';
import { Skeleton, SkeletonGroup } from './Skeleton';

// Chaque onglet est un fichier à part, téléchargé à sa première ouverture
// (la bibliothèque Excel n'est ainsi chargée que par l'onglet Produits).
const PaiementsTab = lazyWithReload(() => import('./admin/PaiementsTab'));
const LivraisonTab = lazyWithReload(() => import('./admin/LivraisonTab'));
const FournisseursTab = lazyWithReload(() => import('./admin/FournisseursTab'));
const DashboardTab = lazyWithReload(() => import('./admin/DashboardTab'));
const CommandesTab = lazyWithReload(() => import('./admin/CommandesTab'));
const ProduitsTab = lazyWithReload(() => import('./admin/ProduitsTab'));
const UtilisateursTab = lazyWithReload(() => import('./admin/UtilisateursTab'));
const LivreursTab = lazyWithReload(() => import('./admin/LivreursTab'));
const MessagesTab = lazyWithReload(() => import('./admin/MessagesTab'));
const AdsTab = lazyWithReload(() => import('./admin/AdsTab'));
const ProfilTab = lazyWithReload(() => import('./admin/ProfilTab'));

const COLLAPSED_KEY = 'lumoo:admin-menu-collapsed';
const STATS_INTERVAL_MS = 60_000;

/** Onglet inscrit dans l'adresse : …/#/commandes (actualiser la page garde l'onglet). */
function tabFromHash(): Tab | null {
  const key = window.location.hash.match(/^#\/([a-z]+)/)?.[1];
  return key && key in tabLabels ? (key as Tab) : null;
}

/** Console d'administration : menu latéral, barre du haut, et un onglet à la fois. */
export default function AdminPanel() {
  const { user, logout } = useAuth();
  const { orders, refreshOrders } = useOrders();
  const { unreadCount: unreadNotifications } = useNotifications();
  const { unreadCount: unreadMessages } = useContactMessages();

  const [tab, setTab] = useState<Tab>(() => tabFromHash() ?? 'dashboard');
  // `key` change à chaque navigation volontaire : l'onglet repart avec les filtres demandés.
  const [request, setRequest] = useState<{ key: number; params: TabParams }>({ key: 0, params: {} });
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSED_KEY) === '1');
  const [drawerOpen, setDrawerOpen] = useState(false);
  /** En dessous, le menu est réduit (tablette) ou caché (téléphone) et s'ouvre par-dessus la page. */
  const wide = useMediaQuery('(min-width: 1280px)');
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const contentRef = useRef<HTMLElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const currentTab = useRef(tab);
  currentTab.current = tab;

  const isAdmin = user?.role === 'admin';

  const navigate = useCallback((next: Tab, params: TabParams = {}) => {
    setTab(next);
    setRequest((r) => ({ key: r.key + 1, params }));
    setDrawerOpen(false);
    contentRef.current?.scrollTo({ top: 0 });
  }, []);

  // L'adresse suit l'onglet, et l'onglet suit les boutons précédent / suivant du navigateur.
  useEffect(() => {
    const hash = `#/${tab}`;
    if (window.location.hash !== hash) window.location.hash = hash;
  }, [tab]);
  // « (2) Commandes · Console Lumoo » : les nouvelles notifications se voient même depuis un autre onglet.
  useEffect(() => {
    const base = `${tabLabels[tab]} · Console Lumoo`;
    document.title = unreadNotifications > 0 ? `(${unreadNotifications}) ${base}` : base;
  }, [tab, unreadNotifications]);
  useEffect(() => {
    const onHash = () => {
      const next = tabFromHash();
      if (next && next !== currentTab.current) navigate(next);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [navigate]);

  // Seule la zone de contenu défile.
  useEffect(() => {
    const { documentElement: html, body } = document;
    const previous = [html.style.overflow, body.style.overflow];
    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    return () => {
      [html.style.overflow, body.style.overflow] = previous;
    };
  }, []);

  useEffect(() => {
    if (!profileOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!profileRef.current?.contains(e.target as Node)) setProfileOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [profileOpen]);
  // Fenêtre agrandie pendant que le menu est ouvert : il reprend sa place normale.
  useEffect(() => { if (wide) setDrawerOpen(false); }, [wide]);

  // Compteurs du menu : quelques octets, relus chaque minute quand l'écran est visible.
  // La liste des commandes n'est rechargée que si leur nombre a changé.
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const knownTotal = useRef<number | null>(null);
  const refreshStats = useCallback(() => {
    apiGetStats().then((s) => {
      if (knownTotal.current !== null && knownTotal.current !== s.totalOrders) refreshOrders();
      knownTotal.current = s.totalOrders;
      setStats(s);
    }).catch(() => { /* hors ligne : on garde les derniers chiffres */ });
  }, [refreshOrders]);
  useEffect(() => {
    if (!isAdmin) return;
    refreshStats();
    const timer = setInterval(() => { if (document.visibilityState !== 'hidden') refreshStats(); }, STATS_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [isAdmin, refreshStats]);

  const consoleValue = useMemo(() => ({ navigate, stats, refreshStats }), [navigate, stats, refreshStats]);

  // SÉCURITÉ : jamais d'administration sans un compte admin connecté (l'API le vérifie aussi).
  if (!user || !isAdmin) return null;

  const toggleMenu = () => {
    if (!wide) { setDrawerOpen(true); return; }
    localStorage.setItem(COLLAPSED_KEY, collapsed ? '0' : '1');
    setCollapsed(!collapsed);
  };

  const iconButton = 'relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-ink transition-colors duration-200 hover:bg-background';
  const ToggleIcon = !wide ? Menu : collapsed ? PanelLeftOpen : PanelLeftClose;
  const toggleLabel = !wide ? 'Ouvrir le menu' : collapsed ? 'Agrandir le menu' : 'Réduire le menu';
  const menuItem = 'flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-sm font-semibold';

  return (
    <ConsoleContext.Provider value={consoleValue}>
      <ConfirmProvider>
        <div className="fixed inset-0 z-50 flex bg-background text-ink">
          <Sidebar
            tab={tab}
            badges={{ commandes: (stats?.byStatus.en_attente ?? 0) + orders.filter(needsCourier).length, messages: unreadMessages }}
            narrow={!wide || collapsed}
            drawerOpen={drawerOpen}
            onNavigate={navigate}
            onCloseDrawer={() => setDrawerOpen(false)}
            shopUrl={SHOP_URL}
          />

          <div className="flex min-w-0 flex-1 flex-col">
            <div className="relative z-30 flex h-[70px] shrink-0 items-center gap-1 border-b border-line bg-white px-3 sm:gap-3 sm:px-6">
              <button type="button" onClick={toggleMenu} aria-label={toggleLabel} title={toggleLabel} aria-expanded={wide ? !collapsed : drawerOpen} className={cn(iconButton, 'sm:-ml-2')}>
                <ToggleIcon aria-hidden="true" className="h-5 w-5" strokeWidth={1.8} />
              </button>

              <GlobalSearch />

              <div className="flex items-center gap-1 sm:gap-3 md:ml-auto">
                <button
                  type="button"
                  onClick={() => setNotificationsOpen(true)}
                  aria-label={unreadNotifications > 0 ? `Notifications, ${unreadNotifications} non lues` : 'Notifications'}
                  className={iconButton}
                >
                  <Bell aria-hidden="true" className="h-5 w-5" strokeWidth={1.8} />
                  {unreadNotifications > 0 && (
                    <span aria-hidden="true" className="absolute right-0.5 top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white ring-2 ring-white">
                      {unreadNotifications > 9 ? '9+' : unreadNotifications}
                    </span>
                  )}
                </button>

                <span aria-hidden="true" className="hidden h-7 w-px bg-line sm:block" />

                <div ref={profileRef} className="relative">
                  <button type="button" onClick={() => setProfileOpen((o) => !o)} aria-expanded={profileOpen} aria-label={`Mon compte, ${user.name}`} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl p-1 transition-colors duration-200 hover:bg-background md:pr-2.5">
                    <Avatar name={user.name} src={user.avatar} />
                    <span className="hidden max-w-[150px] text-left lg:max-w-[220px] md:block">
                      <span className="block truncate text-sm font-bold leading-tight">{user.name}</span>
                      <span className="block text-xs text-ink-soft">Administrateur</span>
                    </span>
                    <ChevronDown aria-hidden="true" className={cn('hidden h-4 w-4 text-ink-soft transition-transform duration-200 md:block', profileOpen && 'rotate-180')} />
                  </button>
                  {profileOpen && (
                    <div className="absolute right-0 top-full mt-2 w-64 animate-fade-in rounded-2xl border border-line bg-white p-2 shadow-lift">
                      <div className="px-3 py-2">
                        <p className="truncate text-sm font-bold">{user.name}</p>
                        <p className="truncate text-xs text-ink-soft">{user.email || user.phone}</p>
                      </div>
                      <button type="button" onClick={() => { setProfileOpen(false); navigate('profil'); }} className={cn(menuItem, 'hover:bg-background')}>
                        <UserRound aria-hidden="true" className="h-[18px] w-[18px] text-ink-soft" /> Mon profil
                      </button>
                      <a href={SHOP_URL} target="_blank" rel="noopener noreferrer" className={cn(menuItem, 'hover:bg-background')}>
                        <Store aria-hidden="true" className="h-[18px] w-[18px] text-ink-soft" /> Voir la boutique
                      </a>
                      <button type="button" onClick={() => void logout()} className={cn(menuItem, 'text-error hover:bg-red-50')}>
                        <LogOut aria-hidden="true" className="h-[18px] w-[18px]" /> Se déconnecter
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <ServerBanner />
            <main ref={contentRef} className="min-h-0 flex-1 overflow-y-auto">
              <Suspense fallback={<Page><SkeletonGroup className="space-y-5"><Skeleton className="h-10 w-64 rounded-xl" /><Skeleton className="h-72 w-full rounded-2xl" /></SkeletonGroup></Page>}>
                {tab === 'dashboard' && <DashboardTab />}
                {tab === 'commandes' && <CommandesTab key={request.key} params={request.params} />}
                {tab === 'produits' && <ProduitsTab key={request.key} params={request.params} />}
                {tab === 'publicites' && <AdsTab />}
                {tab === 'messages' && <MessagesTab />}
                {tab === 'utilisateurs' && <UtilisateursTab key={request.key} params={request.params} />}
                {tab === 'livreurs' && <LivreursTab key={request.key} params={request.params} />}
                {tab === 'paiements' && <PaiementsTab />}
                {tab === 'livraison' && <LivraisonTab />}
                {tab === 'fournisseurs' && <FournisseursTab />}
                {tab === 'profil' && <ProfilTab />}
              </Suspense>
            </main>
          </div>

          {notificationsOpen && (
            <NotificationMenu
              onClose={() => setNotificationsOpen(false)}
              onNavigate={(orderId) => { setNotificationsOpen(false); navigate('commandes', { search: orderId }); }}
            />
          )}
        </div>
      </ConfirmProvider>
    </ConsoleContext.Provider>
  );
}

/**
 * Le serveur (API) ne répond plus : bandeau au-dessus du contenu. Les chiffres affichés peuvent être
 * anciens et les actions échoueront tant que la connexion n'est pas revenue. Au retour, on recharge.
 */
function ServerBanner() {
  const { refreshOrders } = useOrders();
  const status: ApiStatus = useApiStatus(() => { void refreshOrders(); });
  if (status.reachable) return null;
  const Icon = status.online ? CloudOff : WifiOff;
  return (
    <div role="alert" className="flex items-center gap-3 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-amber-950 sm:px-6">
      <Icon aria-hidden="true" className="h-5 w-5 shrink-0 text-amber-700" />
      <p className="min-w-0 flex-1 text-sm leading-snug">
        <span className="font-bold">{status.online ? 'Le serveur Lumoo ne répond pas.' : 'Pas de connexion Internet.'}</span>{' '}
        Les informations affichées peuvent ne pas être à jour et vos modifications ne seront pas enregistrées. Nouvelle tentative automatique toutes les 15 secondes.
      </p>
      <button
        type="button"
        onClick={() => void status.retry()}
        disabled={status.checking}
        className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-amber-100 px-3 text-sm font-bold transition-colors hover:bg-amber-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 disabled:cursor-wait disabled:opacity-70"
      >
        <RefreshCw aria-hidden="true" className={cn('h-4 w-4', status.checking && 'animate-spin motion-reduce:animate-none')} />
        {status.checking ? 'Vérification…' : 'Réessayer'}
      </button>
    </div>
  );
}
