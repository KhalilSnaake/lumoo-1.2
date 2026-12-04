/**
 * Logo Lumoo. Image WebP servie à part (16 Ko, mise en cache par le navigateur) au lieu
 * de l'ancien SVG qui embarquait un PNG base64 de 225 Ko recopié dans chaque page.
 * Le cadre garde les dimensions de l'ancien SVG (largeur `size`, hauteur 75 px) :
 * aucun décalage de mise en page.
 */
export default function Logo({ size = 40, priority = false }: { size?: number; priority?: boolean }) {
  return (
    <img
      src="/logo-lumoo-400.webp"
      srcSet="/logo-lumoo-200.webp 200w, /logo-lumoo-400.webp 400w"
      sizes={`${size}px`}
      alt="Lumoo — Votre marché de proximité"
      width={size}
      height={75}
      style={{ width: size, height: 75, objectFit: 'contain' }}
      decoding="async"
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      draggable={false}
    />
  );
}
