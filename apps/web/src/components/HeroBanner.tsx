import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { scrollToProducts } from './SearchBar';
import { cn } from '../utils/cn';

/**
 * Photos de la bannière. PROVISOIRE : une seule photo (extraite de la maquette Lumoo), cadrée
 * différemment pour chaque slide. À remplacer par des photos sous licence du même type
 * (marché malien, produits frais, sujet à droite), voir docs/design/REFONTE_2026.md :
 * /images/hero-marche.webp, puis /images/hero-2.webp et /images/hero-3.webp.
 */
interface Slide {
  line1: string;
  line2: string;
  cta: 'produits' | 'suivi';
  image: string;
  /** Version de 1 200 px (téléphones, tablettes) : 2 à 3 fois plus légère. */
  imageSmall?: string;
  alt: string;
  /** Cadrage de la photo : mobile puis ordinateur. */
  position: string;
  /** Agrandissement de départ (cadrage plus serré). */
  zoom: number;
  width: number;
  height: number;
}

const SLIDES: Slide[] = [
  {
    line1: 'Votre marché,',
    line2: 'livré chez vous.',
    cta: 'produits',
    image: '/images/hero-marche.webp',
    alt: 'Commerçante souriante tenant un panier de légumes frais au marché',
    position: 'object-[60%_30%] lg:object-[45%_35%]',
    zoom: 1,
    width: 808,
    height: 374,
  },
  {
    line1: 'Livré à votre porte,',
    line2: 'avec le sourire.',
    cta: 'produits',
    image: '/images/hero-2.webp',
    imageSmall: '/images/hero-2-1200.webp',
    alt: 'Livreur Lumoo remettant un carton de légumes frais à une cliente souriante, devant chez elle',
    position: 'object-[85%_40%] lg:object-[100%_40%]',
    zoom: 1,
    width: 2000,
    height: 667,
  },
  {
    line1: 'Des produits frais,',
    line2: 'choisis avec soin.',
    cta: 'produits',
    image: '/images/hero-3.webp',
    imageSmall: '/images/hero-3-1200.webp',
    alt: 'Commerçante souriante choisissant une tomate sur son étal, à côté d\'un carton Lumoo rempli de légumes frais',
    position: 'object-[72%_30%] lg:object-[82%_30%]',
    zoom: 1,
    width: 2000,
    height: 667,
  },
];

const DELAY = 6000;

/**
 * Bannière d'accueil en 3 slides : texte HTML sur fond vert doux (jamais sur la photo), photo à
 * droite. Fondu enchaîné, zoom lent de la photo, texte qui monte. Défilement automatique toutes les
 * 6 s ; seuls le bouton pause et la navigation au clavier l'arrêtent. Hauteur fixe : aucun saut
 * de mise en page.
 */
export default function HeroBanner({ onOpenTracker }: { onOpenTracker?: () => void }) {
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const rootRef = useRef<HTMLElement>(null);

  // Photos chargées à la demande : seule la première au départ, puis la suivante une fois la page
  // chargée, 2 s avant qu'elle n'apparaisse. Évite ~280 Ko au premier affichage.
  const [loadedUpTo, setLoadedUpTo] = useState(0);
  useEffect(() => {
    let timer = 0;
    const warm = () => {
      timer = window.setTimeout(() => setLoadedUpTo((n) => Math.max(n, index + 1)), DELAY - 2000);
    };
    if (document.readyState === 'complete') warm();
    else window.addEventListener('load', warm, { once: true });
    return () => {
      window.removeEventListener('load', warm);
      window.clearTimeout(timer);
    };
  }, [index]);

  const go = useCallback((i: number) => setIndex((i + SLIDES.length) % SLIDES.length), []);

  // Défile tout seul. Seule la navigation au clavier dans la bannière le met en pause.
  // Avec « moins d'animations », les slides changent quand même, mais sans fondu ni zoom (index.css).
  const running = !hovered;
  useEffect(() => {
    if (!running) return;
    const t = window.setTimeout(() => go(index + 1), DELAY);
    return () => window.clearTimeout(t);
  }, [running, index, go]);

  const ctaClass =
    'inline-flex min-h-[52px] w-fit cursor-pointer items-center gap-3 rounded-[14px] bg-primary px-7 text-base font-bold text-white transition-colors duration-200 hover:bg-primary-hover active:scale-[0.98] sm:text-lg';

  return (
    <section
      ref={rootRef}
      aria-roledescription="carrousel"
      aria-label="À la une"
      onFocus={(e) => {
        // Pause seulement pour la navigation au clavier (pas après un clic de souris).
        if ((e.target as HTMLElement).matches(':focus-visible')) setHovered(true);
      }}
      onBlur={(e) => {
        if (!rootRef.current?.contains(e.relatedTarget as Node)) setHovered(false);
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(index + 1);
        if (e.key === 'ArrowLeft') go(index - 1);
      }}
      className="relative h-[480px] overflow-hidden bg-hero-tint min-[480px]:h-[520px] sm:h-[560px] lg:h-[420px] 2xl:h-[460px]"
    >
      {SLIDES.map((s, i) => {
        const active = i === index;
        const Title = i === 0 ? 'h1' : 'h2';
        return (
          <div
            key={i}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} sur ${SLIDES.length}`}
            aria-hidden={!active}
            inert={!active}
            className={cn(
              'absolute inset-0 flex flex-col transition-opacity duration-700 ease-out lg:grid lg:grid-cols-[45fr_55fr]',
              active ? 'z-10 opacity-100' : 'z-0 opacity-0',
            )}
          >
            {/* Texte */}
            <div className="relative z-10 flex shrink-0 flex-col justify-center gap-6 px-4 pb-6 pt-8 sm:px-6 sm:pt-10 lg:gap-8 lg:py-10 lg:pl-10 lg:pr-0 xl:pl-12">
              <Title className="font-display text-hero font-bold text-primary">
                <span key={`a${index}`} className={cn('block', active && 'animate-hero-text')}>
                  {s.line1}
                </span>
                <em
                  key={`b${index}`}
                  className={cn('block font-display italic text-brand-raspberry', active && 'animate-hero-text [animation-delay:120ms]')}
                >
                  {s.line2}
                </em>
              </Title>
              <div key={`c${index}`} className={cn(active && 'animate-hero-text [animation-delay:240ms]')}>
                {s.cta === 'suivi' && onOpenTracker ? (
                  <button type="button" onClick={onOpenTracker} className={ctaClass}>
                    Suivre ma commande
                    <ArrowRight aria-hidden="true" className="h-5 w-5" />
                  </button>
                ) : (
                  <a
                    href="#produits"
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToProducts();
                      history.replaceState(null, '', '#produits');
                    }}
                    className={ctaClass}
                  >
                    Voir les produits
                    <ArrowRight aria-hidden="true" className="h-5 w-5" />
                  </a>
                )}
              </div>
            </div>

            {/* Photo */}
            <div className="relative min-h-0 flex-1 overflow-hidden lg:h-full">
              {(i <= loadedUpTo || active) && (
              <img
                src={s.image}
                srcSet={s.imageSmall ? `${s.imageSmall} 1200w, ${s.image} ${s.width}w` : undefined}
                // Sur téléphone la photo, rognée en hauteur, s'affiche sur ~600 px de large : la version
                // 1 200 px suffit jusqu'aux écrans de densité 2 (la plupart des Android du marché).
                sizes={s.imageSmall ? '(min-width: 1024px) 55vw, 600px' : undefined}
                alt={s.alt}
                width={s.width}
                height={s.height}
                fetchPriority={i === 0 ? 'high' : 'low'}
                loading={i === 0 ? 'eager' : 'lazy'}
                decoding="async"
                style={{ ['--hero-zoom' as string]: s.zoom, transform: `scale(${s.zoom})` }}
                className={cn(
                  'absolute inset-0 h-full w-full object-cover',
                  s.position,
                  active && 'animate-hero-zoom',
                )}
              />
              )}
              {/* Fondu depuis le fond du texte : par le haut sur mobile, par la gauche sur ordinateur. */}
              <div aria-hidden="true" className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-hero-tint to-transparent lg:hidden" />
              <div aria-hidden="true" className="absolute inset-y-0 left-0 hidden w-48 bg-gradient-to-r from-hero-tint via-hero-tint/70 to-transparent lg:block" />
            </div>
          </div>
        );
      })}

    </section>
  );
}
