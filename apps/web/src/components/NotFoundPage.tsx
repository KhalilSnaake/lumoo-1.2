import { useEffect } from 'react';
import { ArrowLeft, PackageSearch, ShoppingBasket, Truck } from 'lucide-react';

interface NotFoundPageProps {
  /** `product` : lien vers un produit retiré ou inconnu (partagé sur WhatsApp, trouvé sur Google). */
  variant?: 'page' | 'product';
  onOpenTracker: () => void;
}

const content = {
  page: {
    title: 'Oups, cette page n’existe pas',
    body: 'Le lien est peut-être incomplet, ou la page a été déplacée. Pas de souci : tous nos produits vous attendent à l’accueil.',
  },
  product: {
    title: 'Ce produit n’est plus disponible',
    body: 'Il a peut-être été retiré du catalogue ou son lien a changé. Découvrez les autres produits Lumoo, livrés chez vous à Bamako et Kati.',
  },
};

/** Page 404 de la boutique (adresse inconnue), aux couleurs de Lumoo, avec des chemins pour repartir. */
export default function NotFoundPage({ variant = 'page', onOpenTracker }: NotFoundPageProps) {
  const t = content[variant];

  // Titre d'onglet clair, et pas d'indexation par Google pour une adresse qui n'existe pas.
  useEffect(() => {
    const previousTitle = document.title;
    document.title = variant === 'product' ? 'Produit introuvable – Lumoo' : 'Page introuvable – Lumoo';
    const robots = document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex';
    document.head.appendChild(robots);
    return () => {
      document.title = previousTitle;
      robots.remove();
    };
  }, [variant]);

  const goHome = (hash = '') => {
    window.location.assign(`/${hash}`);
  };

  return (
    <section aria-labelledby="not-found-title" className="bg-hero-tint">
      <div className="lumoo-container flex flex-col items-center py-16 text-center sm:py-24">
        <div className="relative">
          <p aria-hidden="true" className="select-none text-[7rem] font-black leading-none tracking-tight text-primary/15 sm:text-[10rem]">
            404
          </p>
          <span className="absolute inset-0 m-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-primary text-white shadow-xl shadow-primary/25 sm:h-24 sm:w-24">
            <PackageSearch aria-hidden="true" className="h-10 w-10 sm:h-12 sm:w-12" />
          </span>
        </div>

        <h1 id="not-found-title" className="mt-6 max-w-2xl text-3xl font-black leading-tight text-ink sm:text-4xl">
          {t.title}
        </h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-ink-soft sm:text-lg">{t.body}</p>

        <div className="mt-10 flex w-full max-w-xl flex-col gap-3 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={() => goHome('#produits')}
            className="inline-flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-2xl bg-primary px-6 font-extrabold text-white shadow-lg shadow-primary/20 transition-[background-color,transform] duration-200 hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-[0.98] motion-reduce:transition-none"
          >
            <ShoppingBasket aria-hidden="true" className="h-5 w-5" />
            Voir les produits
          </button>
          <button
            type="button"
            onClick={() => goHome()}
            className="inline-flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-primary bg-white px-6 font-extrabold text-primary transition-[background-color,transform] duration-200 hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-[0.98] motion-reduce:transition-none"
          >
            <ArrowLeft aria-hidden="true" className="h-5 w-5" />
            Retour à l’accueil
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenTracker}
          className="mt-6 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-3 font-bold text-primary underline-offset-4 transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <Truck aria-hidden="true" className="h-5 w-5" />
          Vous cherchiez une commande ? Suivez-la ici
        </button>
      </div>
    </section>
  );
}
