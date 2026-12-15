// Recherche de la barre du haut : commandes, clients, produits et livreurs, depuis n'importe quel onglet (Ctrl / Cmd + K).
import { useDeferredValue, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Bike, Package, ReceiptText, Search, User as UserIcon, X } from 'lucide-react';
import { flushSync } from 'react-dom';
import { formatPhone, useAuth, useOrders, useProducts } from '@lumoo/core';
import type { User } from '@lumoo/core';
import { cn } from '../../utils/cn';
import { useConsole } from './console';
import { fieldClass, fmtMoney, StatusBadge } from './ui';

const normalize = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const digits = (s: string) => s.replace(/\D/g, '');
const SHORTCUT = /mac|iphone|ipad/i.test(navigator.userAgent) ? '⌘ K' : 'Ctrl K';
const LIMIT = 4;

export default function GlobalSearch() {
  const { orders } = useOrders();
  const { products } = useProducts();
  const { users } = useAuth();
  const { navigate } = useConsole();
  const [value, setValue] = useState('');
  const [open, setOpen] = useState(false);
  /** Téléphone : le champ est caché derrière une icône et recouvre la barre quand on l'ouvre. */
  const [expanded, setExpanded] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const query = useDeferredValue(value.trim());

  const show = () => {
    flushSync(() => setExpanded(true)); // le champ doit être visible pour recevoir le focus
    inputRef.current?.focus();
  };
  const hide = () => {
    setOpen(false);
    setExpanded(false);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Une fenêtre ouverte garde le clavier.
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'k' || document.querySelector('[aria-modal="true"]')) return;
      e.preventDefault();
      show();
    };
    const onDown = (e: MouseEvent) => { if (!rootRef.current?.contains(e.target as Node)) hide(); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
  }, []);

  const q = normalize(query);
  const num = digits(query);
  const hit = (...fields: (string | undefined)[]) => fields.some((f) => f && normalize(f).includes(q));
  const phoneHit = (phone: string) => num.length >= 4 && digits(phone).includes(num);
  const active = open && q.length >= 2;
  const foundOrders = active ? orders.filter((o) => hit(o.id, o.customerName) || phoneHit(o.customerPhone)).slice(0, LIMIT) : [];
  const foundProducts = active ? products.filter((p) => hit(p.name)).slice(0, LIMIT) : [];
  const foundUsers = active ? users.filter((u) => hit(u.name, u.email) || phoneHit(u.phone)) : [];
  const accounts = [
    { title: 'Clients et comptes', icon: UserIcon, list: foundUsers.filter((u) => u.role !== 'livreur').slice(0, LIMIT), open: (u: User) => go('utilisateurs', { search: u.name }) },
    { title: 'Livreurs', icon: Bike, list: foundUsers.filter((u) => u.role === 'livreur').slice(0, LIMIT), open: (u: User) => go('livreurs', { livreurId: u.id }) },
  ];

  const go = (...args: Parameters<typeof navigate>) => {
    navigate(...args);
    hide();
    setValue('');
    inputRef.current?.blur();
  };

  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); hide(); return; }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const stops = [inputRef.current!, ...Array.from(rootRef.current!.querySelectorAll<HTMLElement>('[data-result]'))];
    const i = stops.indexOf(document.activeElement as HTMLInputElement);
    if (i < 0) return;
    e.preventDefault();
    stops[(i + (e.key === 'ArrowDown' ? 1 : stops.length - 1)) % stops.length].focus();
  };

  const row = 'flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-1.5 text-left text-sm hover:bg-background focus-visible:bg-background';
  const heading = 'px-3 pb-1 pt-2 text-xs font-semibold text-ink-soft';
  const iconClass = 'h-[18px] w-[18px] shrink-0 text-ink-soft';

  return (
    <>
      <button type="button" onClick={show} aria-label="Rechercher" className="ml-auto flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl hover:bg-background md:hidden">
        <Search aria-hidden="true" className="h-5 w-5" strokeWidth={1.8} />
      </button>

      <div
        ref={rootRef}
        role="search"
        className={cn('min-w-0 max-w-xl flex-1 md:relative md:block', expanded ? 'max-md:absolute max-md:inset-0 max-md:z-10 max-md:flex max-md:max-w-none max-md:items-center max-md:gap-1 max-md:bg-white max-md:pl-3 max-md:pr-1' : 'max-md:hidden')}
        onBlur={(e) => { if (e.relatedTarget && !rootRef.current?.contains(e.relatedTarget)) hide(); }}
        onKeyDown={onKeyDown}
      >
        <div className="relative min-w-0 flex-1">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-soft" strokeWidth={1.8} />
          <input
            ref={inputRef}
            type="search"
            value={value}
            onChange={(e) => { setValue(e.target.value); setOpen(true); }}
            onFocus={() => setOpen(true)}
            onKeyDown={(e) => { if (e.key === 'Enter' && value.trim()) go('commandes', { search: value.trim() }); }}
            placeholder="Rechercher une commande, un client, un produit…"
            aria-label="Rechercher une commande, un client, un produit ou un livreur"
            className={cn(fieldClass, 'w-full text-ellipsis bg-background pl-10 focus:bg-white lg:pr-20')}
          />
          <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-line bg-white px-1.5 py-0.5 font-sans text-xs text-ink-soft lg:block">{SHORTCUT}</kbd>
        </div>
        <button type="button" onClick={hide} aria-label="Fermer la recherche" className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl md:hidden">
          <X aria-hidden="true" className="h-5 w-5" />
        </button>

        {active && (
          <div className="absolute inset-x-0 top-full mt-2 max-h-[70vh] animate-fade-in overflow-y-auto rounded-2xl border border-line bg-white p-2 shadow-lift max-md:inset-x-2">
            {foundOrders.length > 0 && <p className={heading}>Commandes</p>}
            {foundOrders.map((o) => (
              <button key={o.id} data-result type="button" className={row} onClick={() => go('commandes', { search: o.id })}>
                <ReceiptText aria-hidden="true" className={iconClass} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{o.customerName}</span>
                  <span className="block truncate text-xs text-ink-soft">{o.id} · {fmtMoney(o.totalPrice)}</span>
                </span>
                <StatusBadge status={o.status} />
              </button>
            ))}
            {foundProducts.length > 0 && <p className={heading}>Produits</p>}
            {foundProducts.map((p) => (
              <button key={p.id} data-result type="button" className={row} onClick={() => go('produits', { search: p.name })}>
                <Package aria-hidden="true" className={iconClass} />
                <span className="min-w-0 flex-1 truncate font-semibold">{p.name}</span>
                <span className="shrink-0 text-xs text-ink-soft">{fmtMoney(p.price)}</span>
              </button>
            ))}
            {accounts.map(({ title, icon: Icon, list, open: openAccount }) => list.length > 0 && (
              <div key={title}>
                <p className={heading}>{title}</p>
                {list.map((u) => (
                  <button key={u.id} data-result type="button" className={row} onClick={() => openAccount(u)}>
                    <Icon aria-hidden="true" className={iconClass} />
                    <span className="min-w-0 flex-1 truncate font-semibold">{u.name}</span>
                    <span className="shrink-0 text-xs text-ink-soft">{formatPhone(u.phone)}</span>
                  </button>
                ))}
              </div>
            ))}
            <button data-result type="button" className={cn(row, 'font-semibold text-primary')} onClick={() => go('commandes', { search: value.trim() })}>
              <Search aria-hidden="true" className="h-[18px] w-[18px] shrink-0" />
              <span className="truncate">Chercher « {value.trim()} » dans toutes les commandes</span>
            </button>
          </div>
        )}
      </div>
    </>
  );
}
