// Menu latéral. ≥ 1280 px : complet ou réduit aux icônes (au choix). 768–1279 px : icônes.
// Téléphone : caché. Dans ces deux derniers cas, il s'ouvre en entier par-dessus la page.
import { useState, type FocusEvent, type MouseEvent } from 'react';
import { Store, X } from 'lucide-react';
import { useModalDialog } from '../../hooks/useModalDialog';
import { cn } from '../../utils/cn';
import Logo from '../Logo';
import { navSections, type Tab } from './shared';

export default function Sidebar({ tab, badges, narrow, drawerOpen, onNavigate, onCloseDrawer, shopUrl }: {
  tab: Tab;
  badges: Partial<Record<Tab, number>>;
  /** Réduit aux icônes. */
  narrow: boolean;
  drawerOpen: boolean;
  onNavigate: (tab: Tab) => void;
  onCloseDrawer: () => void;
  shopUrl: string;
}) {
  const rail = narrow && !drawerOpen;
  const ref = useModalDialog<HTMLElement>(drawerOpen, onCloseDrawer);
  // Le menu défile : un nom affiché à l'intérieur serait coupé, il est donc posé à côté.
  const [tip, setTip] = useState<{ label: string; top: number } | null>(null);
  const tipFor = (label: string) => {
    if (!rail) return {};
    const show = (e: MouseEvent | FocusEvent) => {
      const box = e.currentTarget.getBoundingClientRect();
      setTip({ label, top: box.top + box.height / 2 });
    };
    const hide = () => setTip(null);
    return { onMouseEnter: show, onFocus: show, onMouseLeave: hide, onBlur: hide };
  };
  const item = cn('relative flex h-11 items-center gap-3 rounded-[11px] px-3 text-sm transition-colors duration-[180ms]', rail && 'justify-center px-0');

  return (
    <>
      {drawerOpen && <div aria-hidden="true" className="fixed inset-0 z-40 animate-fade-in bg-ink/40" onClick={onCloseDrawer} />}
      {/* Réserve la place du menu fixe. */}
      <div aria-hidden="true" className={cn('hidden shrink-0 md:block', narrow ? 'w-[72px]' : 'w-[240px]')} />
      <aside
        ref={ref}
        aria-label="Menu de l'administration"
        role={drawerOpen ? 'dialog' : undefined}
        aria-modal={drawerOpen || undefined}
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex flex-col border-r border-line bg-white max-md:transition-[translate,visibility] max-md:duration-200',
          drawerOpen ? 'translate-x-0 shadow-lift' : 'max-md:invisible max-md:-translate-x-full',
          rail ? 'w-[72px]' : 'w-[264px] md:w-[240px]',
        )}
      >
        <div className={cn('flex h-[88px] shrink-0 items-center justify-between', rail ? 'justify-center' : 'pl-6 pr-2')}>
          {rail ? <img src="/favicon.jpg" alt="Lumoo" className="h-11 w-11 object-contain" /> : <Logo size={136} height={47} priority />}
          {drawerOpen && (
            <button type="button" onClick={onCloseDrawer} aria-label="Fermer le menu" className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl text-ink-soft hover:bg-background">
              <X aria-hidden="true" className="h-5 w-5" />
            </button>
          )}
        </div>

        <nav aria-label="Sections" onScroll={() => setTip(null)} className="hide-scrollbar min-h-0 flex-1 overflow-y-auto px-3 pb-4">
          {navSections.map((section, i) => (
            <div key={section.title} className={cn(i > 0 && (rail ? 'mt-3 border-t border-divider pt-3' : 'mt-6'))}>
              {!rail && <p className="mb-1.5 px-3 text-xs font-semibold text-ink-soft">{section.title}</p>}
              <ul className="space-y-1">
                {section.items.map(({ key, label, icon: Icon }) => {
                  const active = tab === key;
                  const badge = badges[key] ?? 0;
                  return (
                    <li key={key}>
                      <a
                        href={`#/${key}`}
                        onClick={(e) => {
                          if (e.metaKey || e.ctrlKey || e.shiftKey) return; // nouvel onglet du navigateur
                          e.preventDefault();
                          onNavigate(key);
                        }}
                        aria-current={active ? 'page' : undefined}
                        className={cn(item, active ? 'bg-primary-light font-semibold text-primary' : 'font-medium text-ink hover:bg-background')}
                        {...tipFor(label)}
                      >
                        <Icon aria-hidden="true" className={cn('h-5 w-5 shrink-0', active ? 'text-[#15803d]' : 'text-ink-soft')} strokeWidth={1.8} />
                        <span className={rail ? 'sr-only' : 'flex-1 truncate'}>{label}</span>
                        {badge > 0 && (
                          <span className={cn('flex h-5 min-w-5 items-center justify-center rounded-lg bg-primary px-1.5 text-xs font-semibold tabular-nums text-white', rail && 'absolute right-0.5 top-0.5 ring-2 ring-white')}>
                            {badge > 99 ? '99+' : badge}
                            <span className="sr-only"> à traiter</span>
                          </span>
                        )}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-divider p-3">
          <a href={shopUrl} target="_blank" rel="noopener noreferrer" className={cn(item, 'font-medium text-ink hover:bg-background')} {...tipFor('Voir la boutique')}>
            <Store aria-hidden="true" className="h-5 w-5 shrink-0 text-ink-soft" strokeWidth={1.8} />
            <span className={rail ? 'sr-only' : undefined}>Voir la boutique</span>
          </a>
        </div>

        {/* Le nom est déjà lu par les lecteurs d'écran dans le lien. */}
        {rail && tip && (
          <span aria-hidden="true" style={{ top: tip.top }} className="pointer-events-none absolute left-full ml-2 -translate-y-1/2 animate-fade-in whitespace-nowrap rounded-lg bg-primary-dark px-2.5 py-1.5 text-[0.8125rem] font-semibold text-white shadow-lift">
            {tip.label}
          </span>
        )}
      </aside>
    </>
  );
}
