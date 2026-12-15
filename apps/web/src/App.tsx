import { useState, useEffect, Suspense } from 'react';
import { lazyWithReload } from './utils/lazy';
import {
  CartProvider, useCart,
  OrderProvider,
  ProductProvider, useProducts,
  CategoryProvider, useCategories,
  AdProvider,
  AuthProvider, useAuth,
  NotificationProvider,
  SearchProvider,
  getLegalDoc,
  needsClientName,
} from '@lumoo/core';
import { ToastProvider } from './context/ToastContext';
import { ContactMessagesProvider } from './context/ContactMessagesContext';

import Header from './components/Header';
import HeroSection from './components/HeroSection';
import ProductGrid from './components/ProductGrid';
import CartSidebar from './components/CartSidebar';
import CartBuilder from './components/CartBuilder';
import FloatingCartButton from './components/FloatingCartButton';
import WhatsAppButton from './components/WhatsAppButton';
import PopularProducts from './components/PopularProducts';
import Testimonials from './components/Testimonials';
import Footer from './components/Footer';
import AdBanner from './components/AdBanner';
import LazyFallback from './components/LazyFallback';

// Fenêtres chargées à la demande : leur code n'est téléchargé qu'à l'ouverture.
// L'espace admin (et sa bibliothèque Excel) n'est ainsi jamais téléchargé par les clients.
const AdminPanel = lazyWithReload(() => import('./components/AdminPanel'));
const UserManagement = lazyWithReload(() => import('./components/UserManagement'));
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

// Sous-domaine de l'administration (office.lumoo.ml) et adresse de la boutique correspondante.
const IS_OFFICE_HOST = window.location.hostname.startsWith('office.');
const SHOP_URL = IS_OFFICE_HOST
  ? `${window.location.protocol}//${window.location.host.replace(/^office\./, '')}/`
  : '/';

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
                      <ContactMessagesProvider>
                        <MainApp />
                      </ContactMessagesProvider>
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
  const { user, authLoading, showAuth, setShowAuth, passwordRecovery, startPasswordRecovery } = useAuth();
  const { products } = useProducts();
  const { categories } = useCategories();
  const [showAdmin, setShowAdmin] = useState<string | boolean>(false);
  const [showUsers, setShowUsers] = useState(false);
  const [showDashboard, setShowDashboard] = useState<string | boolean>(false);
  const [showTracker, setShowTracker] = useState(false);
  const [showContactForm, setShowContactForm] = useState(false);
  const [legalSlug, setLegalSlug] = useState<string | null>(null);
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
    const slug = params.get('legal');
    if (slug && getLegalDoc(slug)) setLegalSlug(slug);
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

  const closeLegal = () => {
    setLegalSlug(null);
    cleanParam('legal');
  };

  const closeDeletion = () => {
    setShowDeletion(false);
    cleanParam('delete-account');
  };

  // office.lumoo.ml : même site, mais l'espace admin s'ouvre directement (connexion d'abord si besoin).
  // Le contrôle d'accès reste fait par l'API (rôle admin) : le sous-domaine n'est qu'un raccourci.
  useEffect(() => {
    if (!IS_OFFICE_HOST || authLoading) return;
    if (!user) setShowAuth(true);
    else if (user.role === 'admin') setShowAdmin((current) => current || true);
  }, [authLoading, user, setShowAuth]);

  const closeAdmin = () => {
    if (IS_OFFICE_HOST) window.location.href = SHOP_URL;
    else setShowAdmin(false);
  };

  // Accès rapide administration : restreint strictement au rôle admin
  (window as any).openAdmin = () => {
    if (user?.role === 'admin') setShowAdmin(true);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Header 
        onOpenAdmin={(orderId) => user?.role === 'admin' && setShowAdmin(orderId || true)} 
        onOpenTracker={() => setShowTracker(true)}
        onOpenDashboard={() => setShowDashboard(true)}
        onOpenOrder={(id) => setShowDashboard(id)}
        onOpenContact={() => setShowContactForm(true)}
      />
      <HeroSection />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <AdBanner position="top" />
      </div>

      <PopularProducts />
      
      <ProductGrid />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <AdBanner position="middle" />
      </div>

      {/* CTA Banner */}
      <section className="bg-gradient-to-r from-green-50 via-emerald-50 to-teal-50 border-y border-green-100">
        <div className="max-w-4xl mx-auto px-4 py-12 text-center">
          <span className="text-4xl block mb-3">🛒</span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-800 mb-2">Composez votre panier</h2>
          <p className="text-gray-500 text-sm mb-6 max-w-md mx-auto">Sélectionnez les produits alimentaires et légumes frais de votre choix, puis validez votre commande en un clic.</p>
          <CreateCartButton />
        </div>
      </section>

      {/* Features */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { icon: '🚚', title: 'Livraison Rapide', description: 'Recevez vos produits en moins de 24h à domicile.' },
            { icon: '✅', title: 'Produits Frais', description: 'Légumes sélectionnés et contrôlés chaque jour.' },
            { icon: '💳', title: 'Paiement Mobile', description: 'Orange Money, Moov Money, Wave ou à la livraison.' },
            { icon: '💰', title: 'Meilleurs Prix', description: 'Des prix compétitifs et des promotions régulières.' },
          ].map((f, i) => (
            <div key={i} className="bg-white rounded-2xl p-5 border border-gray-100 hover:shadow-lg transition-all hover:-translate-y-1">
              <span className="text-3xl block mb-3">{f.icon}</span>
              <h3 className="font-bold text-gray-800 text-sm mb-1">{f.title}</h3>
              <p className="text-xs text-gray-500 leading-relaxed">{f.description}</p>
            </div>
          ))}
        </div>
      </section>

      <Testimonials />

      <Footer
        onOpenTracker={() => setShowTracker(true)}
        onOpenLegal={(slug) => setLegalSlug(slug)}
        products={products}
        categories={categories}
      />

      <CartSidebar />
      <CartBuilder />
      <FloatingCartButton />
      <WhatsAppButton />

      <Suspense fallback={<LazyFallback />}>
      {showTracker && <OrderTracker onClose={() => setShowTracker(false)} />}

      {showAdmin && <AdminPanel initialOrderId={typeof showAdmin === 'string' ? showAdmin : undefined} onClose={closeAdmin} />}
      {showUsers && <UserManagement onClose={() => setShowUsers(false)} />}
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

function CreateCartButton() {
  const { setIsCartBuilderOpen, totalItems, totalPrice } = useCart();
  const formatPrice = (p: number) => p.toLocaleString('fr-FR');
  return (
    <button onClick={() => setIsCartBuilderOpen(true)} className="group relative inline-flex items-center gap-3 px-8 py-4 bg-gradient-to-r from-green-500 to-emerald-600 text-white font-extrabold rounded-full hover:shadow-2xl hover:shadow-green-200 transition-all hover:scale-105 active:scale-95 text-base">
      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 100 4 2 2 0 000-4z" /></svg>
      Créer mon panier
      {totalItems > 0 && (
        <span className="flex items-center gap-2 ml-2 pl-3 border-l border-white/30">
          <span className="w-6 h-6 bg-white text-green-700 text-xs rounded-full flex items-center justify-center font-bold">{totalItems}</span>
          <span className="text-sm font-bold">{formatPrice(totalPrice)} FCFA</span>
        </span>
      )}
    </button>
  );
}
