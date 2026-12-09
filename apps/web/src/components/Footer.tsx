import Logo from './Logo';
import { OrangeMoneyLogo, WaveLogo, CashLogo } from './PaymentLogos';
import type { Product, Category } from '@lumoo/core';
import { LEGAL_DOC_LINKS, useSearch } from '@lumoo/core';

export default function Footer({
  onOpenTracker,
  onOpenLegal,
  products = [],
  categories = [],
}: {
  onOpenTracker: () => void;
  onOpenLegal: (slug: string) => void;
  products?: Product[];
  categories?: Category[];
}) {
  const { setSearch, setSelectedCategory } = useSearch();

  // Affiche la grille filtrée sur la catégorie (ou tous les produits), puis y fait défiler.
  const showCategory = (category: number | 'all') => {
    setSearch('');
    setSelectedCategory(category);
    document.getElementById('produits')?.scrollIntoView({ behavior: 'smooth' });
  };

  // Compute product counts per category
  const categoryCounts = products.reduce<Record<number, number>>((acc, p) => {
    if (p.published === false) return acc;
    if (p.category_id == null) return acc;
    acc[p.category_id] = (acc[p.category_id] ?? 0) + 1;
    return acc;
  }, {});

  // Sort categories by product count (descending) and take top 5
  const topCategories = categories
    .filter(c => (categoryCounts[c.id] ?? 0) > 0)
    .sort((a, b) => (categoryCounts[b.id] ?? 0) - (categoryCounts[a.id] ?? 0))
    .slice(0, 5);

  return (
    <footer id="apropos" className="bg-gray-900 text-gray-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-28">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand */}
          <div className="md:col-span-1">
            <a 
              href="/" 
              onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
              className="flex items-center gap-3 mb-4 hover:opacity-80 transition-opacity inline-flex group"
            >
              <Logo size={200}/>
              {/* <span className="text-xl font-bold text-white group-hover:scale-105 transition-transform">Lumoo</span> */}
            </a>
            <p className="text-sm text-gray-400">
              Votre marché en ligne pour des produits alimentaires de qualité et des légumes frais livrés chez vous.
            </p>
          </div>

          {/* Links */}
          <div>
            <h3 className="font-bold text-white mb-4 text-sm">Produits</h3>
            <ul className="space-y-2 text-sm">
              {topCategories.length > 0 ? (
                topCategories.map((cat) => (
                  <li key={cat.id}>
                    <a
                      href={`#produits/${cat.slug || cat.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        showCategory(cat.id);
                      }}
                      className="hover:text-green-400 transition-colors"
                    >
                      {cat.name}
                    </a>
                  </li>
                ))
              ) : (
                // Catalogue pas encore chargé (ou vide) : un seul lien, qui fonctionne.
                <li>
                  <a
                    href="#produits"
                    onClick={(e) => { e.preventDefault(); showCategory('all'); }}
                    className="hover:text-green-400 transition-colors"
                  >
                    Tous nos produits
                  </a>
                </li>
              )}
            </ul>
          </div>

          {/* Payment */}
          <div>
            <h3 className="font-bold text-white mb-4 text-sm">Paiement</h3>
              <ul className="space-y-4 text-sm">
                <li className="flex items-center gap-3">
                  <OrangeMoneyLogo className="w-7 h-7 shadow-sm border border-gray-700" />
                  Orange Money
                </li>
                <li className="flex items-center gap-3">
                  <WaveLogo className="w-7 h-7 shadow-sm border border-gray-700" />
                  Wave
                </li>
                <li className="flex items-center gap-3">
                  <CashLogo className="w-7 h-7 shadow-sm border border-gray-700" />
                  À la livraison
                </li>
              </ul>
          </div>

          {/* Contact */}
          <div>
            <h3 className="font-bold text-white mb-4 text-sm">Contact</h3>
            <ul className="space-y-2 text-sm">
              <li className="flex items-center gap-2">
                <span>📞</span> +223 84 00 72 00
              </li>
              <li className="flex items-center gap-2">
                <span>📧</span> contact@lumoo.ml
              </li>
              <li className="flex items-center gap-2">
                <span>📍</span> Bamako, Mali
              </li>
              <li className="flex items-center gap-2">
                <span>🕐</span> Lun - Sam : 7h - 20h
              </li>
            </ul>

            {/* Suivi commande */}
            <button
              onClick={onOpenTracker}
              className="mt-4 w-full px-4 py-2.5 bg-green-700 hover:bg-green-600 text-white text-xs font-bold rounded-xl min-h-11 transition-all flex items-center justify-center gap-2"
            >
              📍 Suivre ma commande
            </button>
          </div>
        </div>

        {/* Bas de page : copyright + liens légaux (À propos / CGU / CGV / Confidentialité / Mentions) */}
        <div className="border-t border-gray-800 mt-10 pt-4 flex flex-col-reverse md:flex-row justify-between items-center gap-2 text-xs text-gray-400">
          <p className="py-2">© 2025 Lumoo. Tous droits réservés.</p>
          <nav aria-label="Informations légales" className="flex flex-wrap items-center justify-center md:justify-end gap-x-4">
            <button
              onClick={() => onOpenLegal('apropos')}
              className="min-h-11 font-semibold text-gray-300 hover:text-green-400 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-400 transition-colors cursor-pointer"
            >
              À propos
            </button>
            {LEGAL_DOC_LINKS.map((l) => (
              <button
                key={l.slug}
                onClick={() => onOpenLegal(l.slug)}
                className="min-h-11 text-gray-400 hover:text-green-400 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-400 transition-colors cursor-pointer"
              >
                {l.label}
              </button>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}
