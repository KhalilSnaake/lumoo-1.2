import { useState, useEffect, Suspense } from 'react';
import { lazyWithReload } from '../utils/lazy';
import { useAuth } from '@lumoo/core';
import Logo from './Logo';
import { tabs } from './admin/shared';
import { Skeleton, SkeletonGroup } from './Skeleton';
import type { Tab } from './admin/shared';

// Chaque onglet est un fichier à part, téléchargé à sa première ouverture
// (la bibliothèque Excel n'est ainsi chargée que par l'onglet Produits).
const PaiementsTab = lazyWithReload(() => import('./admin/PaiementsTab'));
const DashboardTab = lazyWithReload(() => import('./admin/DashboardTab'));
const CommandesTab = lazyWithReload(() => import('./admin/CommandesTab'));
const ProduitsTab = lazyWithReload(() => import('./admin/ProduitsTab'));
const UtilisateursTab = lazyWithReload(() => import('./admin/UtilisateursTab'));
const LivreursTab = lazyWithReload(() => import('./admin/LivreursTab'));
const MessagesTab = lazyWithReload(() => import('./admin/MessagesTab'));
const AdsTab = lazyWithReload(() => import('./admin/AdsTab'));

export default function AdminPanel({ onClose, initialOrderId }: { onClose: () => void; initialOrderId?: string }) {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<Tab>(initialOrderId ? 'commandes' : 'dashboard');
  const [initialSearch] = useState(initialOrderId || '');

  useEffect(() => {
    const body = document.body;
    const documentElement = document.documentElement;
    const previousBodyOverflow = body.style.overflow;
    const previousDocumentOverflow = documentElement.style.overflow;
    const previousBodyPaddingRight = body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - documentElement.clientWidth;

    documentElement.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      body.style.paddingRight = `${scrollbarWidth}px`;
    }

    return () => {
      body.style.overflow = previousBodyOverflow;
      documentElement.style.overflow = previousDocumentOverflow;
      body.style.paddingRight = previousBodyPaddingRight;
    };
  }, []);

  useEffect(() => {
    if (initialOrderId) setActiveTab('commandes');
  }, [initialOrderId]);

  // SÉCURITÉ : Ne jamais afficher le panneau d'administration si l'utilisateur n'est pas connecté en tant qu'admin
  if (!user || user.role !== 'admin') {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 bg-gray-100 flex flex-col">
      <div className="flex-shrink-0 bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <a 
            href="/"
            onClick={(e) => { e.preventDefault(); onClose(); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            className="flex items-center gap-3 hover:opacity-80 transition-opacity group"
          >
            <Logo size={200} />
            <div>
              <h1 className="text-lg font-extrabold text-gray-800 group-hover:text-green-600 transition-colors">Administration</h1>
              <p className="text-xs text-gray-400">Centre de gestion Lumoo</p>
            </div>
          </a>
          <button onClick={onClose} aria-label="Fermer l'administration" className="w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition-colors">
            <svg className="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex gap-1 overflow-x-auto -mb-px">
            {tabs.map(t => (
              <button key={t.key} onClick={() => setActiveTab(t.key)} className={`flex items-center gap-1.5 px-4 py-3 text-sm font-bold whitespace-nowrap border-b-2 transition-all ${activeTab === t.key ? 'border-green-500 text-green-600' : 'border-transparent text-gray-400 hover:text-gray-600'}`}>
                <span>{t.emoji}</span> {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <Suspense fallback={<SkeletonGroup className="p-6"><Skeleton className="h-40 w-full rounded-2xl" /></SkeletonGroup>}>
          {activeTab === 'dashboard' && <DashboardTab />}
          {activeTab === 'commandes' && <CommandesTab initialSearch={initialSearch} />}
          {activeTab === 'produits' && <ProduitsTab />}
          {activeTab === 'publicites' && <AdsTab />}
          {activeTab === 'messages' && <MessagesTab />}
          {activeTab === 'utilisateurs' && <UtilisateursTab />}
          {activeTab === 'livreurs' && <LivreursTab />}
          {activeTab === 'paiements' && <PaiementsTab />}
        </Suspense>
      </div>
    </div>
  );
}
