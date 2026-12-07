import type { ReactNode } from 'react';

/**
 * Squelettes de chargement façon LinkedIn : chaque squelette reprend la forme et la taille
 * exactes du contenu qu'il remplace, pour que rien ne saute quand les données arrivent.
 * Le reflet est défini dans index.css (.skeleton) et s'arrête si l'utilisateur demande
 * moins d'animations.
 */

/** Bloc gris de base. Donner la taille et l'arrondi par className. */
export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`skeleton ${className}`} />;
}

/** Zone en cours de chargement, annoncée une seule fois aux lecteurs d'écran. */
export function SkeletonGroup({ label = 'Chargement…', className = '', children }: { label?: string; className?: string; children: ReactNode }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

/** Répète un squelette `count` fois. */
export function repeat(count: number, render: (i: number) => ReactNode) {
  return Array.from({ length: count }, (_, i) => render(i));
}

/** Carte produit de l'accueil (ProductCard). */
export function ProductCardSkeleton() {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden flex flex-col shadow-sm">
      <Skeleton className="h-44 w-full" />
      <div className="p-4 flex flex-col gap-2.5 flex-1">
        <Skeleton className="h-4 w-4/5 rounded-full" />
        <Skeleton className="h-3 w-1/2 rounded-full" />
        <div className="mt-auto pt-3 flex items-center justify-between">
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-10 w-10 rounded-xl" />
        </div>
      </div>
    </div>
  );
}

/** Carte du carrousel « Produits populaires ». */
export function PopularCardSkeleton() {
  return (
    <div className="flex-shrink-0 w-52 bg-white rounded-2xl border border-gray-100 overflow-hidden">
      <Skeleton className="h-36 w-full" />
      <div className="p-3 flex flex-col gap-2">
        <Skeleton className="h-4 w-3/4 rounded-full" />
        <Skeleton className="h-3 w-1/2 rounded-full" />
        <div className="pt-2 flex items-center justify-between">
          <Skeleton className="h-5 w-14 rounded-full" />
          <Skeleton className="h-9 w-9 rounded-xl" />
        </div>
      </div>
    </div>
  );
}

/** Ligne produit du composeur de panier (vignette + nom + prix + bouton). */
export function ProductRowSkeleton() {
  return (
    <div className="flex items-center gap-3 p-3 bg-white rounded-2xl border border-gray-100">
      <Skeleton className="w-14 h-14 rounded-xl shrink-0" />
      <div className="flex-1 flex flex-col gap-2 min-w-0">
        <Skeleton className="h-4 w-3/4 rounded-full" />
        <Skeleton className="h-3 w-1/3 rounded-full" />
      </div>
      <Skeleton className="w-10 h-10 rounded-xl shrink-0" />
    </div>
  );
}

/** Carte commande (espace client / livreur). */
export function OrderCardSkeleton() {
  return (
    <div className="bg-white rounded-3xl p-5 border border-gray-100 shadow-sm flex flex-col gap-4">
      <div className="flex justify-between items-start">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-3 w-28 rounded-full" />
          <Skeleton className="h-4 w-36 rounded-full" />
        </div>
        <Skeleton className="h-6 w-20 rounded-full" />
      </div>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-3 w-full rounded-full" />
        <Skeleton className="h-3 w-2/3 rounded-full" />
      </div>
      <div className="flex justify-between items-center pt-1">
        <Skeleton className="h-5 w-24 rounded-full" />
        <Skeleton className="h-9 w-28 rounded-xl" />
      </div>
    </div>
  );
}

/** Ligne de liste générique (admin : messages, méthodes de paiement…). */
export function ListRowSkeleton({ avatar = true }: { avatar?: boolean }) {
  return (
    <div className="flex items-center gap-3 p-4 bg-white rounded-2xl border border-gray-100">
      {avatar && <Skeleton className="w-10 h-10 rounded-full shrink-0" />}
      <div className="flex-1 flex flex-col gap-2 min-w-0">
        <Skeleton className="h-4 w-1/3 rounded-full" />
        <Skeleton className="h-3 w-2/3 rounded-full" />
      </div>
      <Skeleton className="h-8 w-16 rounded-xl shrink-0" />
    </div>
  );
}
