// Constantes et composants communs de l'administration — extrait de AdminPanel.tsx (un fichier par onglet, chargé à la demande).
import {
  Ban, Bike, CheckCircle2, CircleCheck, Clock, CreditCard, LayoutDashboard, Mail, Megaphone, Package, PackageOpen, ReceiptText, Store, Truck, Users, X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Order, OrderStatus, PaymentMethod } from '@lumoo/core';
import { useModalDialog } from '../../hooks/useModalDialog';
import { useConfirmOpen } from './console';
import { OrangeMoneyLogo, MoovMoneyLogo, WaveLogo, CashLogo, OnlinePayLogo } from '../PaymentLogos';

export const paymentLogos: Record<PaymentMethod, React.ReactNode> = {
  orange_money: <OrangeMoneyLogo className="h-6 w-6 shrink-0" />,
  moov_money: <MoovMoneyLogo className="h-6 w-6 shrink-0" />,
  wave: <WaveLogo className="h-6 w-6 shrink-0" />,
  livraison: <CashLogo className="h-6 w-6 shrink-0" />,
  ngpay: <OnlinePayLogo className="h-6 w-6 shrink-0" />,
};

export const paymentNames: Record<PaymentMethod, string> = {
  orange_money: 'Orange Money',
  moov_money: 'Moov Money',
  wave: 'Wave',
  livraison: 'Paiement à la livraison',
  ngpay: 'Paiement en ligne (NG Pay)',
};

// ──── Shared constants ────
export const statusLabels: Record<OrderStatus, { label: string; color: string; bg: string; icon: LucideIcon }> = {
  en_attente: { label: 'En attente', color: 'text-amber-900', bg: 'bg-amber-100', icon: Clock },
  confirmee: { label: 'Confirmée', color: 'text-cyan-900', bg: 'bg-cyan-100', icon: CircleCheck },
  en_preparation: { label: 'En préparation', color: 'text-violet-800', bg: 'bg-violet-100', icon: PackageOpen },
  en_livraison: { label: 'En livraison', color: 'text-blue-800', bg: 'bg-blue-100', icon: Truck },
  livree: { label: 'Livrée', color: 'text-green-800', bg: 'bg-green-100', icon: CheckCircle2 },
  annulee: { label: 'Annulée', color: 'text-red-800', bg: 'bg-red-100', icon: Ban },
};

export function DeliveryProofBadge({ code, receivedBy }: { code: string, receivedBy?: string }) {
  return (
    <div className="bg-green-50 border border-green-200 rounded-2xl p-3 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-green-100 text-green-800 flex items-center justify-center"><CheckCircle2 aria-hidden="true" className="h-5 w-5" /></div>
        <div>
          <p className="text-xs font-bold text-green-800">Preuve de livraison</p>
          <p className="text-sm font-bold text-gray-800">Reçu par : <span className="text-green-700">{receivedBy || 'Client'}</span></p>
        </div>
      </div>
      <div className="text-right">
        <p className="text-xs font-semibold text-gray-600">Code validé</p>
        <p className="text-sm font-black font-mono text-gray-600 tracking-widest">{code}</p>
      </div>
    </div>
  );
}

export const statusFlow: OrderStatus[] = ['en_attente', 'confirmee', 'en_preparation', 'en_livraison', 'livree'];

export type Tab = 'dashboard' | 'commandes' | 'produits' | 'utilisateurs' | 'livreurs' | 'publicites' | 'messages' | 'paiements' | 'livraison' | 'fournisseurs' | 'profil';

/** Commande prête à partir mais confiée à personne. */
export const needsCourier = (o: Order) => !o.livreurId && (o.status === 'confirmee' || o.status === 'en_preparation');

/** Menu latéral, par sections. */
export const navSections: { title: string; items: { key: Tab; label: string; icon: LucideIcon }[] }[] = [
  {
    title: 'Principal',
    items: [
      { key: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
      { key: 'commandes', label: 'Commandes', icon: ReceiptText },
      { key: 'livreurs', label: 'Livreurs', icon: Bike },
      { key: 'produits', label: 'Produits', icon: Package },
      { key: 'fournisseurs', label: 'Fournisseurs', icon: Store },
    ],
  },
  {
    title: 'Communication',
    items: [
      { key: 'messages', label: 'Messages', icon: Mail },
      { key: 'publicites', label: 'Publicités', icon: Megaphone },
    ],
  },
  {
    title: 'Configuration',
    items: [
      { key: 'utilisateurs', label: 'Utilisateurs', icon: Users },
      { key: 'paiements', label: 'Moyens de paiement', icon: CreditCard },
      { key: 'livraison', label: 'Livraison', icon: Truck },
    ],
  },
];

export const tabLabels = {
  ...Object.fromEntries(navSections.flatMap((s) => s.items.map((i) => [i.key, i.label]))),
  // Hors du menu latéral : ouvert depuis le menu du compte, en haut à droite (…/#/profil).
  profil: 'Mon profil',
} as Record<Tab, string>;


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
  // Une confirmation affichée par-dessus prend le clavier.
  const ref = useModalDialog<HTMLDivElement>(!useConfirmOpen(), onClose);
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className={`relative bg-white rounded-2xl shadow-2xl w-full ${sizeClass[size]} max-h-[90vh] overflow-y-auto animate-slide-up`}>
        <div className="sticky top-0 bg-white p-5 border-b border-gray-100 flex items-center justify-between rounded-t-2xl z-10">
          <h3 className="text-base font-extrabold text-ink">{title}</h3>
          <button onClick={onClose} aria-label="Fermer" className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-slate-100 hover:text-ink"><X aria-hidden="true" className="h-5 w-5" /></button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

/** Étape suivante d'une commande et texte du bouton qui la déclenche. */
export function nextStep(status: OrderStatus): { status: OrderStatus; label: string } | null {
  switch (status) {
    case 'en_attente': return { status: 'confirmee', label: 'Confirmer' };
    case 'confirmee': return { status: 'en_preparation', label: 'Préparer' };
    case 'en_preparation': return { status: 'en_livraison', label: 'Mettre en livraison' };
    case 'en_livraison': return { status: 'livree', label: 'Marquer livrée' };
    default: return null;
  }
}
