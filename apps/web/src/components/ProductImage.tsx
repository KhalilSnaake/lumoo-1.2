import { useEffect, useState, type ImgHTMLAttributes } from 'react';
import { ShoppingBasket } from 'lucide-react';

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & {
  src?: string | null;
  /** Appelé quand la vignette de repli remplace l'image (absente ou en échec). */
  onFallback?: () => void;
  /** Taille de l'emoji de repli (classe Tailwind). */
  fallbackSize?: string;
  /**
   * Miniature 400 px fournie par l'API (`image_thumb_url`). Proposée au navigateur via srcset :
   * il ne télécharge la photo 1 200 px que si l'affichage le demande (data chère).
   */
  thumbSrc?: string | null;
};

/**
 * Photo de produit avec repli : si le produit n'a pas d'image ou si elle ne charge pas
 * (réseau lent, lien mort), on affiche une vignette propre au lieu du texte « alt » cassé.
 * La vignette occupe la place réservée par le parent : pas de saut de contenu.
 */
export default function ProductImage({ src, alt = '', className = '', onFallback, fallbackSize = 'text-2xl', thumbSrc, ...img }: Props) {
  const [failed, setFailed] = useState(false);

  // Nouvelle image (produit modifié par l'admin) : on retente le chargement.
  useEffect(() => { setFailed(false); }, [src]);

  const showFallback = !src || failed;
  useEffect(() => { if (showFallback) onFallback?.(); }, [showFallback, onFallback]);

  if (showFallback) {
    return (
      <div
        role={alt ? 'img' : undefined}
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : true}
        className={`${className} flex flex-col items-center justify-center gap-1 bg-cream text-primary/45 ${fallbackSize}`}
      >
        <ShoppingBasket aria-hidden="true" className="h-[1.25em] w-[1.25em]" strokeWidth={1.5} />
      </div>
    );
  }

  return (
    <img
      {...img}
      src={src}
      srcSet={thumbSrc ? `${thumbSrc} 400w, ${src} 1200w` : undefined}
      // Sans indication du parent : vignette (≈ moitié d'écran sur mobile, 320 px au-delà).
      sizes={thumbSrc ? (img.sizes ?? '(max-width: 640px) 50vw, 320px') : undefined}
      alt={alt}
      loading={img.loading ?? 'lazy'}
      decoding="async"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
