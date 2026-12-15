import { Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import type { Product, Category } from '@lumoo/core';
import { LEGAL_DOC_LINKS, LUMOO_WHATSAPP, useSearch } from '@lumoo/core';
import Logo from './Logo';
import { scrollToProducts } from './SearchBar';
import { usePaymentMethods } from '../hooks/usePaymentMethods';

const link =
  'inline-flex min-h-11 cursor-pointer items-center rounded text-[0.9375rem] text-white/80 transition-colors duration-200 hover:text-white hover:underline hover:decoration-brand-lime hover:decoration-2 hover:underline-offset-4';

/** Pied de page vert forêt profond. Coordonnées officielles, catégories de l'API, paiements activés. */
export default function Footer({
  onOpenTracker,
  onOpenLegal,
  onOpenContact,
  products = [],
  categories = [],
}: {
  onOpenTracker: () => void;
  onOpenLegal: (slug: string) => void;
  onOpenContact?: () => void;
  products?: Product[];
  categories?: Category[];
}) {
  const { setSearch, setSelectedCategory } = useSearch();
  const methods = usePaymentMethods();
  const year = new Date().getFullYear();

  const showCategory = (category: number | 'all') => {
    setSearch('');
    setSelectedCategory(category);
    scrollToProducts();
  };

  const counts = products.reduce<Record<number, number>>((acc, p) => {
    if (p.published !== false && p.category_id != null) acc[p.category_id] = (acc[p.category_id] ?? 0) + 1;
    return acc;
  }, {});
  const topCategories = categories
    .filter((c) => (counts[c.id] ?? 0) > 0)
    .sort((a, b) => (counts[b.id] ?? 0) - (counts[a.id] ?? 0))
    .slice(0, 6);

  return (
    <footer id="apropos" className="bg-primary-hover text-white">
      <div className="lumoo-container pb-8 pt-12 sm:pt-16">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr] lg:gap-12">
          {/* Marque */}
          <div>
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              aria-label="Lumoo, retour en haut de la page"
              className="inline-flex rounded-[16px] bg-white px-4 py-2 transition-opacity duration-200 hover:opacity-90"
            >
              <Logo size={150} height={52} />
            </a>
            <p className="mt-5 max-w-sm text-[0.9375rem] leading-relaxed text-white/80">
              Votre marché en ligne au Mali : produits alimentaires et du quotidien, commandés en quelques clics et
              livrés chez vous.
            </p>
            <button type="button" onClick={() => onOpenLegal('apropos')} className={`${link} mt-2 font-semibold text-white`}>
              En savoir plus sur Lumoo
            </button>
          </div>

          {/* Catégories */}
          <nav aria-labelledby="footer-cats">
            <h2 id="footer-cats" className="mb-3 text-base font-bold">
              Nos produits
            </h2>
            <ul>
              {topCategories.map((cat) => (
                <li key={cat.id}>
                  <button type="button" onClick={() => showCategory(cat.id)} className={link}>
                    {cat.name}
                  </button>
                </li>
              ))}
              <li>
                <button type="button" onClick={() => showCategory('all')} className={link}>
                  Tous les produits
                </button>
              </li>
            </ul>
          </nav>

          {/* Aide */}
          <nav aria-labelledby="footer-help">
            <h2 id="footer-help" className="mb-3 text-base font-bold">
              Aide
            </h2>
            <ul>
              <li>
                <button type="button" onClick={onOpenTracker} className={link}>
                  Suivre ma commande
                </button>
              </li>
              {onOpenContact && (
                <li>
                  <button type="button" onClick={onOpenContact} className={link}>
                    Nous contacter
                  </button>
                </li>
              )}
              <li>
                <button type="button" onClick={() => onOpenLegal('cgv')} className={link}>
                  Conditions de vente
                </button>
              </li>
            </ul>
            {methods.length > 0 && (
              <div className="mt-6">
                <h2 className="mb-3 text-base font-bold">Paiement</h2>
                <ul className="flex flex-wrap gap-2">
                  {methods.map(({ id, label, Logo: PayLogo }) => (
                    <li key={id} title={label}>
                      <PayLogo className="h-9 w-9" />
                      <span className="sr-only">{label}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </nav>

          {/* Contact */}
          <div>
            <h2 className="mb-3 text-base font-bold">Contact</h2>
            <ul className="space-y-0.5">
              <li>
                <a href="tel:+22384007200" className={`${link} gap-2.5`}>
                  <Phone aria-hidden="true" className="h-4 w-4 text-brand-lime" /> +223 84 00 72 00
                </a>
              </li>
              <li>
                <a href={`https://wa.me/c/${LUMOO_WHATSAPP}`} target="_blank" rel="noopener noreferrer" className={`${link} gap-2.5`}>
                  <MessageCircle aria-hidden="true" className="h-4 w-4 text-brand-lime" /> Boutique WhatsApp
                </a>
              </li>
              <li>
                <a href="mailto:contact@lumoo.ml" className={`${link} gap-2.5`}>
                  <Mail aria-hidden="true" className="h-4 w-4 text-brand-lime" /> contact@lumoo.ml
                </a>
              </li>
              <li className="flex min-h-11 items-center gap-2.5 text-[0.9375rem] text-white/80">
                <MapPin aria-hidden="true" className="h-4 w-4 text-brand-lime" /> Bamako, Mali
              </li>
              <li className="flex min-h-11 items-center gap-2.5 text-[0.9375rem] text-white/80">
                <Clock aria-hidden="true" className="h-4 w-4 text-brand-lime" /> Lun – Sam : 7 h – 20 h
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col-reverse items-center justify-between gap-3 border-t border-white/15 pt-5 md:flex-row">
          <p className="text-sm text-white/75">© {year} Lumoo. Tous droits réservés.</p>
          <nav aria-label="Informations légales" className="flex flex-wrap items-center justify-center gap-x-5 md:justify-end">
            <button type="button" onClick={() => onOpenLegal('apropos')} className={`${link} text-sm`}>
              À propos
            </button>
            {LEGAL_DOC_LINKS.map((l) => (
              <button key={l.slug} type="button" onClick={() => onOpenLegal(l.slug)} className={`${link} text-sm`}>
                {l.label}
              </button>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}
