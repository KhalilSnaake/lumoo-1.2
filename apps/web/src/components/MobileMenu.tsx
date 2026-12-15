import { useRef, useState } from 'react';
import { LEGAL_DOC_LINKS, LUMOO_WHATSAPP, useAuth, useCategories, useNotifications, useProducts, useSearch } from '@lumoo/core';
import {
  Bell,
  ChevronDown,
  Home,
  Info,
  LayoutGrid,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Scale,
  ShoppingBasket,
  Truck,
  User,
  X,
} from 'lucide-react';
import Logo from './Logo';
import { useModalDialog } from '../hooks/useModalDialog';
import { scrollToProducts } from './SearchBar';
import { cn } from '../utils/cn';

interface MobileMenuProps {
  open: boolean;
  onClose: () => void;
  onHome: () => void;
  onProducts: () => void;
  onOpenTracker?: () => void;
  onOpenDashboard: () => void;
  onOpenNotifications: () => void;
  onOpenContact?: () => void;
  onOpenLegal?: (slug: string) => void;
}

const item =
  'flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-[12px] px-3 text-left text-base font-semibold text-ink transition-colors duration-200 hover:bg-cream';

/** Menu latéral mobile (s'ouvre depuis la gauche). Échap ferme, le focus reste dans le menu. */
export default function MobileMenu(props: MobileMenuProps) {
  const { open, onClose } = props;
  const closeRef = useRef<HTMLButtonElement>(null);
  const ref = useModalDialog<HTMLDivElement>(open, onClose, closeRef);
  const { user, isLoggedIn, logout, setShowAuth } = useAuth();
  const { unreadCount } = useNotifications();
  const { categories } = useCategories();
  const { products } = useProducts();
  const { setSearch, setSelectedCategory } = useSearch();
  const [catOpen, setCatOpen] = useState(false);
  const [legalOpen, setLegalOpen] = useState(false);

  if (!open) return null;

  const run = (action?: () => void) => () => {
    onClose();
    action?.();
  };

  const withProducts = new Set(products.filter((p) => p.published !== false).map((p) => p.category_id));
  const cats = categories.filter((c) => withProducts.has(c.id));

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <div className="absolute inset-0 animate-fade-in bg-ink/45" onClick={onClose} aria-hidden="true" />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        className="absolute inset-y-0 left-0 flex w-[min(340px,88vw)] animate-slide-in-left flex-col bg-white shadow-lift"
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <Logo size={118} height={41} />
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Fermer le menu"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-[12px] text-ink hover:bg-cream"
          >
            <X aria-hidden="true" className="h-6 w-6" />
          </button>
        </div>

        <nav aria-label="Menu principal" className="flex-1 overflow-y-auto px-3 py-3">
          <ul className="space-y-0.5">
            <li>
              <button type="button" onClick={run(props.onHome)} className={item}>
                <Home aria-hidden="true" className="h-5 w-5 text-primary" /> Accueil
              </button>
            </li>
            <li>
              <button type="button" onClick={run(props.onProducts)} className={item}>
                <ShoppingBasket aria-hidden="true" className="h-5 w-5 text-primary" /> Nos produits
              </button>
            </li>
            {cats.length > 0 && (
              <li>
                <button type="button" onClick={() => setCatOpen((v) => !v)} aria-expanded={catOpen} className={item}>
                  <LayoutGrid aria-hidden="true" className="h-5 w-5 text-primary" /> Catégories
                  <ChevronDown aria-hidden="true" className={cn('ml-auto h-5 w-5 text-ink-soft transition-transform duration-200', catOpen && 'rotate-180')} />
                </button>
                {catOpen && (
                  <ul className="mb-1 ml-11 space-y-0.5">
                    {cats.map((c) => (
                      <li key={c.id}>
                        <button
                          type="button"
                          onClick={run(() => {
                            setSearch('');
                            setSelectedCategory(c.id);
                            scrollToProducts();
                          })}
                          className="flex min-h-11 w-full cursor-pointer items-center rounded-[10px] px-3 text-left text-[0.9375rem] text-ink hover:bg-cream"
                        >
                          {c.name}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            )}
            {props.onOpenTracker && (
              <li>
                <button type="button" onClick={run(props.onOpenTracker)} className={item}>
                  <Truck aria-hidden="true" className="h-5 w-5 text-primary" /> Suivre ma commande
                </button>
              </li>
            )}
            <li>
              {isLoggedIn ? (
                <button type="button" onClick={run(props.onOpenDashboard)} className={item}>
                  <User aria-hidden="true" className="h-5 w-5 text-primary" /> Mon compte
                  {user?.name && <span className="ml-auto max-w-[110px] truncate text-sm font-normal text-ink-soft">{user.name}</span>}
                </button>
              ) : (
                <button type="button" onClick={run(() => setShowAuth(true))} className={item}>
                  <User aria-hidden="true" className="h-5 w-5 text-primary" /> Connexion / Inscription
                </button>
              )}
            </li>
            {isLoggedIn && (
              <li>
                <button type="button" onClick={run(props.onOpenNotifications)} className={item}>
                  <Bell aria-hidden="true" className="h-5 w-5 text-primary" /> Notifications
                  {unreadCount > 0 && (
                    <span className="ml-auto rounded-full bg-brand-raspberry px-2 py-0.5 text-xs font-bold text-white">{unreadCount}</span>
                  )}
                </button>
              </li>
            )}
            {props.onOpenContact && (
              <li>
                <button type="button" onClick={run(props.onOpenContact)} className={item}>
                  <Mail aria-hidden="true" className="h-5 w-5 text-primary" /> Nous contacter
                </button>
              </li>
            )}
            <li>
              <a href={`https://wa.me/c/${LUMOO_WHATSAPP}`} target="_blank" rel="noopener noreferrer" className={item} onClick={onClose}>
                <MessageCircle aria-hidden="true" className="h-5 w-5 text-[#128C7E]" /> Notre boutique WhatsApp
              </a>
            </li>
            {props.onOpenLegal && (
              <>
                <li>
                  <button type="button" onClick={run(() => props.onOpenLegal?.('apropos'))} className={item}>
                    <Info aria-hidden="true" className="h-5 w-5 text-primary" /> À propos
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => setLegalOpen((v) => !v)} aria-expanded={legalOpen} className={item}>
                    <Scale aria-hidden="true" className="h-5 w-5 text-primary" /> Informations légales
                    <ChevronDown aria-hidden="true" className={cn('ml-auto h-5 w-5 text-ink-soft transition-transform duration-200', legalOpen && 'rotate-180')} />
                  </button>
                  {legalOpen && (
                    <ul className="mb-1 ml-11 space-y-0.5">
                      {LEGAL_DOC_LINKS.map((l) => (
                        <li key={l.slug}>
                          <button
                            type="button"
                            onClick={run(() => props.onOpenLegal?.(l.slug))}
                            className="flex min-h-11 w-full cursor-pointer items-center rounded-[10px] px-3 text-left text-[0.9375rem] text-ink hover:bg-cream"
                          >
                            {l.label}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              </>
            )}
            {isLoggedIn && (
              <li className="mt-2 border-t border-line pt-2">
                <button type="button" onClick={run(logout)} className={cn(item, 'text-error hover:bg-red-50')}>
                  <LogOut aria-hidden="true" className="h-5 w-5" /> Déconnexion
                </button>
              </li>
            )}
          </ul>
        </nav>

        <div className="space-y-1.5 border-t border-line bg-cream px-5 py-4 text-sm text-ink-soft">
          <a href="tel:+22384007200" className="flex min-h-9 items-center gap-2 hover:text-primary">
            <Phone aria-hidden="true" className="h-4 w-4" /> +223 84 00 72 00
          </a>
          <a href="mailto:contact@lumoo.ml" className="flex min-h-9 items-center gap-2 hover:text-primary">
            <Mail aria-hidden="true" className="h-4 w-4" /> contact@lumoo.ml
          </a>
          <p className="flex min-h-9 items-center gap-2">
            <MapPin aria-hidden="true" className="h-4 w-4" /> Bamako, Mali
          </p>
        </div>
      </div>
    </div>
  );
}
