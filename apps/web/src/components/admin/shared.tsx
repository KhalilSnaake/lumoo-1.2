// Constantes et composants communs de l'administration — extrait de AdminPanel.tsx (un fichier par onglet, chargé à la demande).
import type { OrderStatus, PaymentMethod, UserRole } from '@lumoo/core';
import { OrangeMoneyLogo, MoovMoneyLogo, WaveLogo, CashLogo, OnlinePayLogo } from '../PaymentLogos';

export const paymentLogos: Record<PaymentMethod, React.ReactNode> = {
  orange_money: <OrangeMoneyLogo className="w-4 h-4" />,
  moov_money: <MoovMoneyLogo className="w-4 h-4" />,
  wave: <WaveLogo className="w-4 h-4" />,
  livraison: <CashLogo className="w-4 h-4" />,
  ngpay: <OnlinePayLogo className="w-4 h-4" />,
};

export const paymentNames: Record<PaymentMethod, string> = {
  orange_money: 'Orange Money',
  moov_money: 'Moov Money',
  wave: 'Wave',
  livraison: 'Paiement à la livraison',
  ngpay: 'Paiement en ligne (NG Pay)',
};

// ──── Shared constants ────
export const statusLabels: Record<OrderStatus, { label: string; color: string; bg: string; emoji: string }> = {
  en_attente: { label: 'En attente', color: 'text-yellow-700', bg: 'bg-yellow-100', emoji: '⏳' },
  confirmee: { label: 'Confirmée', color: 'text-blue-700', bg: 'bg-blue-100', emoji: '✅' },
  en_preparation: { label: 'En préparation', color: 'text-purple-700', bg: 'bg-purple-100', emoji: '📦' },
  en_livraison: { label: 'En livraison', color: 'text-orange-700', bg: 'bg-orange-100', emoji: '🚚' },
  livree: { label: 'Livrée', color: 'text-green-700', bg: 'bg-green-100', emoji: '🎉' },
  annulee: { label: 'Annulée', color: 'text-red-700', bg: 'bg-red-100', emoji: '❌' },
};

export function DeliveryProofBadge({ code, receivedBy }: { code: string, receivedBy?: string }) {
  return (
    <div className="bg-green-50 border border-green-200 rounded-2xl p-3 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center text-xl">✅</div>
        <div>
          <p className="text-[10px] font-bold text-green-600 uppercase tracking-widest">Preuve de livraison</p>
          <p className="text-xs font-bold text-gray-800">Reçu par : <span className="text-green-700">{receivedBy || 'Client'}</span></p>
        </div>
      </div>
      <div className="text-right">
        <p className="text-[8px] font-bold text-gray-400 uppercase">Code validé</p>
        <p className="text-sm font-black font-mono text-gray-600 tracking-widest">{code}</p>
      </div>
    </div>
  );
}

export const statusFlow: OrderStatus[] = ['en_attente', 'confirmee', 'en_preparation', 'en_livraison', 'livree'];

export const roleLabels: Record<UserRole, { label: string; emoji: string; color: string; bg: string }> = {
  admin: { label: 'admin', emoji: '👨‍💼', color: 'text-red-700', bg: 'bg-red-100' },
  client: { label: 'Client', emoji: '👤', color: 'text-blue-700', bg: 'bg-blue-100' },
  livreur: { label: 'Livreur', emoji: '🛵', color: 'text-orange-700', bg: 'bg-orange-100' },
};



export type Tab = 'dashboard' | 'commandes' | 'produits' | 'utilisateurs' | 'livreurs' | 'publicites' | 'messages' | 'paiements';

export const tabs: { key: Tab; label: string; emoji: string }[] = [
  { key: 'dashboard', label: 'Dashboard', emoji: '📊' },
  { key: 'commandes', label: 'Commandes', emoji: '📦' },
  { key: 'produits', label: 'Produits', emoji: '🍎' },
  { key: 'publicites', label: 'Publicités', emoji: '📢' },
  { key: 'messages', label: 'Messages', emoji: '💬' },
  { key: 'utilisateurs', label: 'Utilisateurs', emoji: '👥' },
  { key: 'livreurs', label: 'Livreurs', emoji: '🛵' },
  { key: 'paiements', label: 'Paiements', emoji: '💳' },
];


export type ModalSize = 'sm' | 'md' | 'lg' | 'xl';

export function Modal({
  title,
  onClose,
  children,
  size = 'md',
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  size?: ModalSize;
}) {
  const sizeClass: Record<ModalSize, string> = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  };
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className={`relative bg-white rounded-3xl shadow-2xl w-full ${sizeClass[size]} max-h-[90vh] overflow-y-auto animate-slide-up`}>
        <div className="sticky top-0 bg-white p-5 border-b border-gray-100 flex items-center justify-between rounded-t-2xl z-10">
          <h3 className="font-bold text-gray-800">{title}</h3>
          <button onClick={onClose} aria-label="Fermer" className="relative after:absolute after:-inset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 w-7 h-7 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition-colors"><svg className="w-3.5 h-3.5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}
