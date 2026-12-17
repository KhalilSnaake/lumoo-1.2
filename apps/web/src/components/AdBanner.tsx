import { useMemo } from 'react';
import { useAds } from '@lumoo/core';
import type { AdPosition } from '@lumoo/core';

/**
 * Publicité gérée dans l'admin (offre réelle). Une seule annonce, tirée au hasard une fois
 * par chargement (pas de changement à chaque rendu), sans texte posé sur l'image.
 * Rien n'est affiché s'il n'y a pas d'annonce active : aucun espace vide.
 */
export default function AdBanner({ position, className = '' }: { position: AdPosition; className?: string }) {
  const { ads, loading } = useAds();

  const ad = useMemo(() => {
    const active = ads.filter((a) => a.position === position && a.active);
    return active.length ? active[Math.floor(Math.random() * active.length)] : null;
  }, [ads, position]);

  if (loading || !ad) return null;

  const image = (
    <img
      src={ad.image_url}
      // Copie de 800 px pour les téléphones (data chère), photo complète (1 600 px max) sur grand écran.
      srcSet={ad.image_thumb_url ? `${ad.image_thumb_url} 800w, ${ad.image_url} 1600w` : undefined}
      sizes="(min-width: 1440px) 1344px, calc(100vw - 32px)"
      alt={ad.title}
      loading="lazy"
      decoding="async"
      className="h-full w-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.02]"
    />
  );

  return (
    <aside aria-label="Publicité" className={`lumoo-container ${className}`}>
      <div className="group relative aspect-[16/4.5] w-full overflow-hidden rounded-[24px] border border-line bg-cream sm:aspect-[21/5]">
        {ad.link_url ? (
          <a href={ad.link_url} target="_blank" rel="noopener noreferrer" className="block h-full w-full">
            {image}
          </a>
        ) : (
          image
        )}
        <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-ink-soft">
          Publicité
        </span>
      </div>
    </aside>
  );
}
