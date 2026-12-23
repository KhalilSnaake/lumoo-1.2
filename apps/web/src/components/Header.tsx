import { useEffect, useRef, useState } from 'react';
import { useAuth, useCart, useNotifications } from '@lumoo/core';
import { Bell, ChevronDown, ListChecks, LogOut, Menu, ShoppingCart, Truck, User } from 'lucide-react';
import Logo from './Logo';
import NotificationMenu from './NotificationMenu';
import NotificationToast from './NotificationToast';
import SearchBar, { scrollToProducts } from './SearchBar';
import MobileMenu from './MobileMenu';
import { cn } from '../utils/cn';

export interface HeaderProps {
  onOpenTracker: () => void;
  onOpenDashboard: () => void;
  onOpenOrder?: (id: string) => void;
  onOpenContact?: () => void;
  onOpenLegal?: (slug: string) => void;
  onNavigateHome?: () => void;
}

function Avatar({ avatar, size }: { avatar: string; size: 'sm' | 'md' }) {
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-cream',
        size === 'sm' ? 'h-8 w-8 text-sm' : 'h-10 w-10 text-lg',
      )}
    >
      {avatar?.startsWith('http') ? <img src={avatar} alt="" className="h-full w-full object-cover" /> : <User aria-hidden="true" className="h-4 w-4 text-primary" />}
    </span>
  );
}

/**
 * En-tête collant, blanc.
 * - Ordinateur (≥ 1024 px) : logo, recherche, « Suivre ma commande », compte, panier.
 * - Mobile : menu à gauche, logo au centre, panier à droite ; recherche pleine largeur dessous.
 * Pas de flou d'arrière-plan : les fenêtres ouvertes depuis l'en-tête restent bien en plein écran.
 */
export default function Header({
  onOpenTracker,
  onOpenDashboard,
  onOpenOrder,
  onOpenContact,
  onOpenLegal,
  onNavigateHome,
}: HeaderProps) {
  const { totalItems, setIsCartOpen, setIsCartBuilderOpen } = useCart();
  const { user, isLoggedIn, logout, setShowAuth } = useAuth();
  const { unreadCount, markAsRead } = useNotifications();
  const [menuOpen, setMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!userMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) setUserMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setUserMenuOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [userMenuOpen]);

  // Le panier n'existe que pour les visiteurs et les clients (pas pour l'admin ni le livreur).
  const isSimpleUser = !isLoggedIn || user?.role === 'client';
  const canTrack = user?.role !== 'livreur';
  // Client connecté, panier vide : le bouton propose de composer un panier (liste des produits).
  // Dès le premier article, il redevient « Mon panier » pour finir la commande.
  const compose = isLoggedIn && totalItems === 0;
  const CartIcon = compose ? ListChecks : ShoppingCart;
  const openCart = () => (compose ? setIsCartBuilderOpen(true) : setIsCartOpen(true));
  const cartLabel = compose ? 'Créer un panier' : totalItems > 0 ? `Mon panier, ${totalItems} article${totalItems > 1 ? 's' : ''}` : 'Mon panier, vide';

  const goHome = () => {
    if (onNavigateHome) onNavigateHome();
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goToProducts = () => {
    if (window.location.pathname !== '/') {
      onNavigateHome?.();
      setTimeout(scrollToProducts, 100);
    } else scrollToProducts();
  };

  const countBadge = (className: string) =>
    totalItems > 0 && (
      <span
        key={totalItems}
        aria-hidden="true"
        className={cn(
          'flex h-5 min-w-5 animate-count-pop items-center justify-center rounded-full bg-brand-raspberry px-1 text-[11px] font-bold tabular-nums text-white',
          className,
        )}
      >
        {totalItems > 99 ? '99+' : totalItems}
      </span>
    );

  const notifLabel = !isLoggedIn ? 'Notifications : connectez-vous pour les recevoir' : unreadCount > 0 ? `Notifications, ${unreadCount} non lue${unreadCount > 1 ? 's' : ''}` : 'Notifications';
  // Visiteur : la cloche reste visible et ouvre la connexion (les notifications suivent les commandes du compte).
  const openNotifications = () => (isLoggedIn ? setShowNotifMenu(true) : setShowAuth(true));
  const notifBadge = unreadCount > 0 && (
    <span key={unreadCount} aria-hidden="true" className="absolute right-1 top-1 flex h-[18px] min-w-[18px] animate-count-pop items-center justify-center rounded-full bg-brand-raspberry px-1 text-[11px] font-bold tabular-nums text-white ring-2 ring-white motion-reduce:animate-none">
      {unreadCount > 99 ? '99+' : unreadCount}
    </span>
  );

  const iconBtn =
    'relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-[12px] text-ink transition-colors duration-200 hover:bg-cream';

  return (
    <>
      <header
        className={cn(
          'sticky top-0 z-40 border-b bg-white transition-[box-shadow,border-color] duration-200',
          scrolled ? 'border-line shadow-soft' : 'border-transparent',
        )}
      >
        <div className="lumoo-container flex flex-wrap items-center gap-x-2 gap-y-2 py-2 lg:h-[84px] lg:flex-nowrap lg:gap-x-6 lg:py-0">
          {/* Menu (mobile) */}
          <button type="button" onClick={() => setMenuOpen(true)} aria-label="Ouvrir le menu" aria-expanded={menuOpen} className={cn(iconBtn, 'lg:hidden')}>
            <Menu aria-hidden="true" className="h-6 w-6" />
          </button>
          {/* Cloche + panier à droite, on équilibre à gauche pour garder le logo centré */}
          {isSimpleUser && <span aria-hidden="true" className="h-11 w-11 shrink-0 lg:hidden" />}

          {/* Logo : centré sur mobile */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              goHome();
            }}
            aria-label="Lumoo, accueil"
            className="flex flex-1 justify-center rounded-[12px] transition-opacity duration-200 hover:opacity-85 lg:flex-none lg:justify-start"
          >
            <Logo size={118} height={41} priority className="lg:hidden" />
            <Logo size={176} height={61} priority className="hidden lg:block" />
          </a>

          {/* Recherche : 2e rangée pleine largeur sur mobile, au centre sur ordinateur */}
          <SearchBar className="order-last w-full pb-1 lg:order-none lg:max-w-[560px] lg:flex-1 lg:pb-0" />

          {/* Actions ordinateur */}
          <nav aria-label="Navigation principale" className="hidden items-center gap-1 lg:ml-auto lg:flex">
            {canTrack && (
              <button
                type="button"
                onClick={onOpenTracker}
                aria-label="Suivre ma commande"
                className="inline-flex min-h-11 whitespace-nowrap cursor-pointer items-center gap-2 rounded-[12px] px-3 text-[0.9375rem] font-semibold text-ink transition-colors duration-200 hover:bg-cream hover:text-primary"
              >
                <Truck aria-hidden="true" className="h-5 w-5 text-primary" />
                {/* Connecté, écran moyen : libellé court pour laisser de la place à la recherche. */}
                {isLoggedIn ? <><span className="xl:hidden">Suivi</span><span className="hidden xl:inline">Suivre ma commande</span></> : 'Suivre ma commande'}
              </button>
            )}
            {onOpenContact && (
              <button
                type="button"
                onClick={onOpenContact}
                className={cn('hidden min-h-11 cursor-pointer items-center rounded-[12px] px-3 text-[0.9375rem] font-semibold text-ink-soft transition-colors duration-200 hover:bg-cream hover:text-primary', isLoggedIn ? '2xl:inline-flex' : 'xl:inline-flex')}
              >
                Contact
              </button>
            )}

            <span aria-hidden="true" className="mx-1 h-7 w-px bg-line" />

            <button
              type="button"
              onClick={openNotifications}
              aria-label={notifLabel}
              className={iconBtn}
            >
              <Bell aria-hidden="true" className="h-5 w-5" />
              {notifBadge}
            </button>

            {isLoggedIn && user ? (
              <div className="relative" ref={userMenuRef}>
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((v) => !v)}
                  aria-expanded={userMenuOpen}
                  aria-haspopup="menu"
                  aria-label={`Mon compte : ${user.name?.trim() || user.phone || user.email || 'client'}`}
                  className="flex min-h-11 cursor-pointer items-center gap-2 rounded-[12px] px-2 text-left text-ink transition-colors duration-200 hover:bg-cream"
                >
                  <Avatar avatar={user.avatar} size="sm" />
                  {/* Les infos du client à la place de « Mon compte » : nom, puis téléphone (ou e-mail). */}
                  <span className="flex min-w-0 max-w-[160px] flex-col leading-tight">
                    <span className="truncate text-[0.9375rem] font-bold">{user.name?.trim() || 'Mon compte'}</span>
                    {(user.phone || user.email) && (
                      <span className="truncate text-xs font-medium text-ink-soft">{user.phone || user.email}</span>
                    )}
                  </span>
                  <ChevronDown aria-hidden="true" className={cn('h-4 w-4 text-ink-soft transition-transform duration-200', userMenuOpen && 'rotate-180')} />
                </button>
                {userMenuOpen && (
                  <div role="menu" className="absolute right-0 top-[calc(100%+8px)] z-50 w-56 animate-fade-in overflow-hidden rounded-[16px] border border-line bg-white p-2 shadow-lift">
                    {/* Pas de rappel du nom : le bouton juste au-dessus l'affiche déjà. */}
                    <button
                      role="menuitem"
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        onOpenDashboard();
                      }}
                      className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-[12px] px-3 text-left text-[0.9375rem] font-semibold text-ink hover:bg-cream"
                    >
                      <User aria-hidden="true" className="h-5 w-5 text-primary" /> Mon compte
                    </button>
                    <button
                      role="menuitem"
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        logout();
                      }}
                      className="mt-1 flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-[12px] border-t border-line px-3 text-left text-[0.9375rem] font-semibold text-error hover:bg-red-50"
                    >
                      <LogOut aria-hidden="true" className="h-5 w-5" /> Déconnexion
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowAuth(true)}
                className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[12px] px-3 text-[0.9375rem] font-semibold text-ink transition-colors duration-200 hover:bg-cream hover:text-primary"
              >
                <User aria-hidden="true" className="h-5 w-5 text-primary" />
                Connexion
              </button>
            )}

            {isSimpleUser && (
              <button
                type="button"
                onClick={openCart}
                aria-label={cartLabel}
                className="relative ml-2 inline-flex min-h-12 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-[14px] bg-primary px-4 xl:px-5 text-base font-bold text-white transition-colors duration-200 hover:bg-primary-hover active:scale-[0.98]"
              >
                <CartIcon aria-hidden="true" className="h-5 w-5" />
                {compose ? 'Créer un panier' : 'Mon panier'}
                {countBadge('ml-0.5 bg-brand-lime text-ink')}
              </button>
            )}
          </nav>

          {/* Notifications (mobile) : bien visibles à droite du logo, pas cachées dans le menu */}
          <button type="button" onClick={openNotifications} aria-label={notifLabel} className={cn(iconBtn, 'lg:hidden')}>
            <Bell aria-hidden="true" className="h-6 w-6" />
            {notifBadge}
          </button>

          {/* Panier (mobile) */}
          {isSimpleUser && (
            <button type="button" onClick={openCart} aria-label={cartLabel} className={cn(iconBtn, 'bg-primary text-white hover:bg-primary-hover lg:hidden')}>
              <CartIcon aria-hidden="true" className="h-6 w-6" />
              {countBadge('absolute -right-1.5 -top-1.5 ring-2 ring-white')}
            </button>
          )}
        </div>
      </header>

      {/* Titre de chaque nouvelle notification, par-dessus tout ; un appui ouvre la commande ou la liste. */}
      {isLoggedIn && (
        <NotificationToast
          onOpen={(n) => {
            if (n.orderId && onOpenOrder) {
              void markAsRead(n.id);
              onOpenOrder(n.orderId);
            } else {
              setShowNotifMenu(true);
            }
          }}
        />
      )}

      {showNotifMenu && (
        <NotificationMenu
          onClose={() => setShowNotifMenu(false)}
          onNavigate={(orderId) => {
            setShowNotifMenu(false);
            onOpenOrder?.(orderId);
          }}
        />
      )}

      <MobileMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        onHome={goHome}
        onProducts={goToProducts}
        onOpenTracker={canTrack ? onOpenTracker : undefined}
        onOpenDashboard={onOpenDashboard}
        onOpenNotifications={() => setShowNotifMenu(true)}
        onOpenContact={onOpenContact}
        onOpenLegal={onOpenLegal}
      />
    </>
  );
}
