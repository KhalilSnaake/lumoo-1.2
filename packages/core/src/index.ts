// Configuration et client HTTP (API Laravel /api/v1)
export { initCore } from './lib/config';
export type { CoreConfig, AuthMode } from './lib/config';
export type { AsyncStorageLike } from './lib/storage';
export { ApiError, errorMessage, isApiReachable, onApiReachability, onUnauthorized } from './lib/http';
export type { FieldErrors } from './lib/http';

// Administration : appelée seulement par la console (apps/admin)
export { enableAdminApi } from './admin';
export type { AdminApi } from './admin';

// Types métier
export * from './types';

// Services (un fichier par domaine de l'API)
export * from './services/api';
export * from './services/auth';
export * from './services/catalog';
export * from './services/couriers';
export * from './services/contact';
export * from './services/notifications';
export * from './services/phone';
export * from './services/delivery';
export * from './services/deliveryAdmin';
export * from './services/supplierAdmin';
export * from './hooks/usePhoneVerification';
export * from './hooks/useDeliveryChoice';
export * from './hooks/useApiStatus';
export * from './utils/pricing';
export * from './utils/format';
export * from './utils/phone';
export * from './utils/notificationSound';

// Contenu légal partagé (CGU/CGV/confidentialité/mentions) — source unique web + mobile
export * from './legal/documents';

// Contexts (providers + hooks) — NOT ToastContext / ContactMessagesContext (web-only)
export * from './context/AuthContext';
export * from './context/CartContext';
export * from './context/OrderContext';
export * from './context/ProductContext';
// CategoryContext exporte sa propre forme `Category` (created_at) : on n'exporte que le provider,
// le hook et le type du contexte pour éviter le conflit avec `Category` de ./types.
export type { CategoryContextType } from './context/CategoryContext';
export { CategoryProvider, useCategories } from './context/CategoryContext';
export * from './context/AdContext';
export * from './context/NotificationContext';
export * from './context/SearchContext';
