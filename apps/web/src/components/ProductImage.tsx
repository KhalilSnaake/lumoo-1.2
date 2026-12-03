import { useEffect, useState, type ImgHTMLAttributes } from 'react';

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & {
  src?: string | null;
  /** Appelé quand la vignette de repli remplace l'image (absente ou en échec). */
  onFallback?: () => void;
  /** Taille de l'emoji de repli (classe Tailwind). */
  fallbackSize?: string;
};

/**
 * Photo de produit avec repli : si le produit n'a pas d'image ou si elle ne charge pas
 * (réseau lent, lien mort), on affiche une vignette propre au lieu du texte « alt » cassé.
 * La vignette occupe la place réservée par le parent : pas de saut de contenu.
 */
export default function ProductImage({ src, alt = '', className = '', onFallback, fallbackSize = 'text-2xl', ...img }: Props) {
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
        className={`${className} flex items-center justify-center bg-gradient-to-br from-green-50 to-emerald-100 ${fallbackSize}`}
      >
        <span aria-hidden="true">🛒</span>
      </div>
    );
  }

  return (
    <img
      {...img}
      src={src}
      alt={alt}
      loading={img.loading ?? 'lazy'}
      decoding="async"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
