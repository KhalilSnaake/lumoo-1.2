import { useState, useEffect, useCallback, Suspense } from 'react';
import { lazyWithReload } from './utils/lazy';
import {
  CartProvider, useCart,
  OrderProvider,
  ProductProvider, useProducts,
  CategoryProvider, useCategories,
  AdProvider, useAds,
  AuthProvider, useAuth,
  NotificationProvider,
  SearchProvider,
  getLegalDoc,
  needsClientName,
  useApiStatus,
} from '@lumoo/core';
import { ToastProvider } from './context/ToastContext';

import Header from './components/Header';
import HeroBanner from './components/HeroBanner';
import ProductGrid from './components/ProductGrid';
import CartSidebar from './components/CartSidebar';
import CartBuilder from './components/CartBuilder';
import MobileCartBar from './components/MobileCartBar';
import TrustSection from './components/TrustSection';
import { ListChecks } from 'lucide-react';
import { formatPrice, productIdFromPath } from './utils/product';
import ProductModal from './components/ProductModal';
import Footer from './components/Footer';
import AdBanner from './components/AdBanner';
import LazyFallback from './components/LazyFallback';
import NotFoundPage from './components/NotFoundPage';
import { ConnectionBanner, ServerUnavailable } from './components/ServerStatus';

// Fenêtres chargées à la demande : leur code n'est téléchargé qu'à l'ouverture.
// L'administration n'est pas ici : c'est une application à part (apps/admin, office.<domaine>).
const UserDashboard = lazyWithReload(() => import('./components/UserDashboard'));
const AuthDialog = lazyWithReload(() => import('./components/AuthDialog'));
const OrderTracker = lazyWithReload(() => import('./components/OrderTracker'));
const LegalModal = lazyWithReload(() => import('./components/LegalModal'));
const AboutPage = lazyWithReload(() => import('./components/AboutPage'));
const AccountDeletionModal = lazyWithReload(() => import('./components/AccountDeletionModal'));
const ContactForm = lazyWithReload(() => import('./components/ContactForm'));
const ResetPasswordModal = lazyWithReload(() => import('./components/ResetPasswordModal'));
const ClientNameDialog = lazyWithReload(() => import('./components/ClientNameDialog'));

const NAME_LATER_KEY = 'lumoo:name-later';

/** Page légale demandée par l'adresse (?legal=cgv), si elle existe. */
const legalSlugFromUrl = (): string | null => {
  const slug = new URLSearchParams(window.location.search).get('legal');
  return slug && getLegalDoc(slug) ? slug : null;
};

/** L'entrée d'historique courante a été ajoutée par l'ouverture d'une page légale. */
const isLegalHistoryEntry = () => !!(window.history.state as { lumooLegal?: boolean } | null)?.lumooLegal;

/** Adresses que la boutique sait afficher ; toute autre adresse montre la page 404. */
const isKnownPath = (pathname: string) =>
  pathname === '/' || pathname === '/index.html' || productIdFromPath(pathname) !== null;

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <NotificationProvider>
          <CategoryProvider>
            <ProductProvider>
              <SearchProvider>
                <AdProvider>
                  <CartProvider>
                    <OrderProvider>
                      <MainApp />
                    </OrderProvider>
                  </CartProvider>
                </AdProvider>
              </SearchProvider>
            </ProductProvider>
          </CategoryProvider>
        </NotificationProvider>
      </AuthProvider>

    </ToastProvider>
  );
}

function MainApp() {
  const { user, showAuth, setShowAuth, passwordRecovery, startPasswordRecovery } = useAuth();
  const { products, loading: productsLoading, fetchProducts } = useProducts();
  const { categories, fetchCategories } = useCategories();
  const { fetchAds } = useAds();
  // Page 404 : adresse inconnue, ou lien vers un produit retiré.
  const [notFound, setNotFound] = useState<'page' | 'product' | null>(() =>
    isKnownPath(window.location.pathname) ? null : 'page');
  // Serveur injoignable : au retour, on recharge ce qui n'a pas pu arriver.
  const apiStatus = useApiStatus(useCallback(() => {
    void fetchProducts();
    void fetchCategories();
    void fetchAds();
  }, [fetchProducts, fetchCategories, fetchAds]));
  const serverDown = !apiStatus.reachable;
  // Bouton « retour » du navigateur : on réévalue l'adresse (page 404, page légale ouverte ou non).
  useEffect(() => {
    const onPop = () => {
      setNotFound(isKnownPath(window.location.pathname) ? null : 'page');
      setLegalSlug(legalSlugFromUrl());
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const nothingLoaded = products.length === 0 && !productsLoading;
  const [showDashboard, setShowDashboard] = useState<string | boolean>(false);
  const [showTracker, setShowTracker] = useState(false);
  const [showContactForm, setShowContactForm] = useState(false);
  const [legalSlug, setLegalSlug] = useState<string | null>(legalSlugFromUrl);
  const [showDeletion, setShowDeletion] = useState(false);
  // « Plus tard » sur la demande du nom : on ne redemande pas avant la prochaine visite.
  const [nameLater, setNameLater] = useState(() => sessionStorage.getItem(NAME_LATER_KEY) === '1');
  const askNameLater = () => {
    sessionStorage.setItem(NAME_LATER_KEY, '1');
    setNameLater(true);
  };

  // Ouvre une page légale (?legal=confidentialite) ou la page de suppression de
  // compte (?delete-account) directement depuis l'URL → URLs publiques partageables
  // requises par les stores (confidentialité + suppression de compte).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has('delete-account')) setShowDeletion(true);

    // Lien « mot de passe oublié » reçu par email : ?reset_token=…&email=…
    // On retire aussitôt le jeton de l'URL (historique, partage d'écran, en-tête Referer).
    const resetToken = params.get('reset_token');
    const resetEmail = params.get('email');
    if (resetToken && resetEmail) {
      startPasswordRecovery(resetToken, resetEmail);
      const url = new URL(window.location.href);
      url.searchParams.delete('reset_token');
      url.searchParams.delete('email');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
  }, [startPasswordRecovery]);

  const cleanParam = (key: string) => {
    const url = new URL(window.location.href);
    if (url.searchParams.has(key)) {
      url.searchParams.delete(key);
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
  };

  // Page légale ouverte depuis le site : l'adresse devient ?legal=<page> (partageable, et le bouton
  // Retour du navigateur la referme). Passer d'une page légale à une autre remplace l'entrée.
  const openLegal = (slug: string) => {
    if (!getLegalDoc(slug)) return;
    const url = new URL(window.location.href);
    url.searchParams.set('legal', slug);
    const href = url.pathname + url.search + url.hash;
    if (isLegalHistoryEntry()) window.history.replaceState({ ...window.history.state, lumooLegal: true }, '', href);
    else window.history.pushState({ lumooLegal: true }, '', href);
    setLegalSlug(slug);
  };

  // Fermeture : si l'entrée vient de openLegal, on revient en arrière (l'adresse redevient celle
  // d'avant, popstate referme la fenêtre) ; sinon (lien direct ?legal=…), on nettoie l'adresse.
  const closeLegal = () => {
    if (isLegalHistoryEntry()) {
      window.history.back();
      return;
    }
    setLegalSlug(null);
    cleanParam('legal');
  };

  const closeDeletion = () => {
    setShowDeletion(false);
    cleanParam('delete-account');
  };

  // Lien direct /#produits : le catalogue arrive après le premier affichage. Une fois les
  // produits chargés, on recale la page sur le catalogue (sous l'en-tête collant).
  const productsReady = products.length > 0;
  useEffect(() => {
    if (productsReady && window.location.hash === '#produits') {
      requestAnimationFrame(() => document.getElementById('produits')?.scrollIntoView({ block: 'start' }));
    }
  }, [productsReady]);

  return (
    <div className="min-h-screen bg-background">
      <a
        href="#produits"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-[12px] focus:bg-primary focus:px-4 focus:py-3 focus:font-bold focus:text-white"
      >
        Aller aux produits
      </a>
      <Header
        onOpenTracker={() => setShowTracker(true)}
        onOpenDashboard={() => setShowDashboard(true)}
        onOpenOrder={(id) => setShowDashboard(id)}
        onOpenContact={() => setShowContactForm(true)}
        onOpenLegal={openLegal}
      />

      {serverDown && !(nothingLoaded && !notFound) && <ConnectionBanner status={apiStatus} />}

      <main>
        {notFound ? (
          <NotFoundPage variant={notFound} onOpenTracker={() => setShowTracker(true)} />
        ) : serverDown && nothingLoaded ? (
          <ServerUnavailable status={apiStatus} />
        ) : (
          <>
            <HeroBanner onOpenTracker={() => setShowTracker(true)} />

            <ProductGrid />

            {/* Offres réelles gérées dans l'admin, séparées l'une de l'autre et jamais collées à la bannière. */}
            <AdBanner position="top" className="mb-12" />

            <CartBuilderInvite />

            <TrustSection onOpenTracker={() => setShowTracker(true)} />

            <ProductFromUrl onMissing={() => setNotFound('product')} />

            <AdBanner position="middle" className="my-12" />
          </>
        )}
      </main>

      <Footer
        onOpenTracker={() => setShowTracker(true)}
        onOpenLegal={openLegal}
        onOpenContact={() => setShowContactForm(true)}
        products={products}
        categories={categories}
      />

      <MobileCartBar />
      <CartSidebar />
      <CartBuilder />

      <Suspense fallback={<LazyFallback />}>
      {showTracker && <OrderTracker onClose={() => setShowTracker(false)} />}

      {showDashboard && <UserDashboard initialOrderId={typeof showDashboard === 'string' ? showDashboard : undefined} onClose={() => setShowDashboard(false)} />}

      {/* Contact Form Modal */}
      {showContactForm && <ContactForm onClose={() => setShowContactForm(false)} />}

      {/* À propos (couleurs + design spécifiques Lumoo) */}
      {legalSlug === 'apropos' && <AboutPage onClose={closeLegal} />}

      {/* Documents légaux (CGU/CGV/confidentialité/mentions) — source partagée avec le mobile */}
      {legalSlug && legalSlug !== 'apropos' && <LegalModal slug={legalSlug} onClose={closeLegal} />}

      {/* Suppression de compte (URL publique ?delete-account — exigence Google Play) */}
      {showDeletion && <AccountDeletionModal onClose={closeDeletion} />}

      {/* Reset password (après clic sur le lien email) */}
      {passwordRecovery && <ResetPasswordModal />}

      {/* Auth Modal */}
      {showAuth && <AuthDialog onClose={() => setShowAuth(false)} />}

      {/* Nouveau client (compte créé par code WhatsApp) : on lui demande son nom. */}
      {!showAuth && !nameLater && needsClientName(user) && <ClientNameDialog onClose={askNameLater} />}
      </Suspense>
    </div>
  );
}

/**
 * Accès au composeur de panier (liste de courses), fonctionnalité existante conservée.
 * Bandeau sobre, sans photo ni chiffre inventé.
 */
function CartBuilderInvite() {
  const { setIsCartBuilderOpen, totalItems, totalPrice } = useCart();
  const { user, isLoggedIn } = useAuth();
  if (isLoggedIn && user?.role !== 'client') return null;
  return (
    <section aria-labelledby="builder-title" className="bg-primary text-white">
      <div className="lumoo-container lumoo-container--wide py-10 sm:py-14">
        <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:gap-8">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-brand-lime text-primary sm:h-20 sm:w-20">
            <ListChecks aria-hidden="true" className="h-8 w-8 sm:h-10 sm:w-10" />
          </span>
          <div className="flex-1">
            <h2 id="builder-title" className="text-2xl font-black leading-tight sm:text-3xl lg:text-4xl">
              Vous avez une liste de courses ?
            </h2>
            <p className="mt-2 max-w-2xl text-base leading-relaxed text-white/85 sm:text-lg">
              Composez votre panier produit par produit dans une seule fenêtre, puis validez la livraison et le paiement.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsCartBuilderOpen(true)}
            className="inline-flex min-h-[56px] w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-brand-lime px-8 text-lg font-extrabold text-primary shadow-lg transition-[background-color,transform] duration-200 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white active:scale-[0.98] motion-reduce:transition-none md:w-auto"
          >
            Composer mon panier
            {totalItems > 0 && <span className="font-semibold text-primary/80">· {formatPrice(totalPrice)}</span>}
          </button>
        </div>
      </div>
    </section>
  );
}

/**
 * Lien direct vers un produit (lumoo.ml/produit/riz-parfume-25-kg-12, partagé sur WhatsApp ou trouvé
 * sur Google) : la page d'accueil s'affiche avec la fiche du produit ouverte par-dessus. Aussi après
 * « suivant » dans l'historique. Produit retiré ou inconnu : page « Ce produit n'est plus disponible ».
 */
function ProductFromUrl({ onMissing }: { onMissing: () => void }) {
  const { products, loading } = useProducts();
  const [id, setId] = useState(() => productIdFromPath(window.location.pathname));

  useEffect(() => {
    const onPop = () => setId(productIdFromPath(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const product = id === null ? undefined : products.find((p) => p.id === id);

  useEffect(() => {
    if (id !== null && !loading && products.length > 0 && !product) {
      setId(null);
      onMissing();
    }
  }, [id, loading, products.length, product, onMissing]);

  if (!product) return null;
  return <ProductModal product={product} onClose={() => setId(null)} />;
}
