/**
 * Logo Lumoo (panier + « Votre Marché de Proximité »).
 * Fichier image à part (public/logo-lumoo.webp, 33 Ko) : le navigateur le garde en cache.
 * Avant, l'image était collée en base64 dans le code (300 Ko de JavaScript sur chaque page).
 * La source d'origine reste dans public/logo lumoo.svg.
 */
export default function Logo({ size = 40 }: { size?: number }) {
  return (
    <img
      src="/logo-lumoo.webp"
      alt="Lumoo"
      width={size}
      height={75}
      decoding="async"
      className="object-contain"
      style={{ width: size, height: 75 }}
    />
  );
}
