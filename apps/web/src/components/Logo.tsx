/**
 * Logo Lumoo. Image WebP servie à part (16 Ko, mise en cache par le navigateur) au lieu
 * de l'ancien SVG qui embarquait un PNG base64 de 225 Ko recopié dans chaque page.
 * Sans `height`, le cadre garde les dimensions de l'ancien SVG (largeur `size`, hauteur 75 px).
 * Avec `height`, la hauteur suit le format réel du logo (400 × 139).
 */
export default function Logo({
  size = 40,
  height,
  priority = false,
  className,
}: {
  size?: number;
  height?: number;
  priority?: boolean;
  className?: string;
}) {
  const h = height ?? 75;
  return (
    <img
      src="/logo-lumoo-400.webp"
      srcSet="/logo-lumoo-200.webp 200w, /logo-lumoo-400.webp 400w"
      sizes={`${size}px`}
      alt="Lumoo — Votre marché de proximité"
      width={size}
      height={h}
      style={{ width: size, height: h, objectFit: 'contain' }}
      className={className}
      decoding="async"
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      draggable={false}
    />
  );
}
