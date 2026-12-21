import { useEffect } from 'react';
import { AdProvider, AuthProvider, CategoryProvider, NotificationProvider, OrderProvider, ProductProvider, useAuth } from '@lumoo/core';
import AdminPanel from './components/AdminPanel';
import LoginPage from './components/LoginPage';
import { ContactMessagesProvider } from './context/ContactMessagesContext';
import { ToastProvider } from './context/ToastContext';

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <Gate />
      </AuthProvider>
    </ToastProvider>
  );
}

/** Rien n'est chargé (commandes, comptes, messages…) tant qu'un administrateur n'est pas connecté. */
function Gate() {
  const { user, passwordRecovery, startPasswordRecovery } = useAuth();

  // Lien « mot de passe oublié » reçu par e-mail : on retire aussitôt le jeton de l'adresse.
  useEffect(() => {
    const url = new URL(window.location.href);
    const token = url.searchParams.get('reset_token');
    const email = url.searchParams.get('email');
    if (!token || !email) return;
    startPasswordRecovery(token, email);
    window.history.replaceState({}, '', url.pathname + url.hash);
  }, [startPasswordRecovery]);

  if (user?.role !== 'admin' || passwordRecovery) return <LoginPage />;

  return (
    <NotificationProvider pollWhenHidden>
      <CategoryProvider>
        <ProductProvider>
          <AdProvider>
            <OrderProvider>
              <ContactMessagesProvider>
                <AdminPanel />
              </ContactMessagesProvider>
            </OrderProvider>
          </AdProvider>
        </ProductProvider>
      </CategoryProvider>
    </NotificationProvider>
  );
}
