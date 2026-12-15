import type { ButtonHTMLAttributes } from 'react';
import type { LucideIcon } from 'lucide-react';

/**
 * Bouton d'action (modifier, supprimer, exporter…) : icône SVG Lucide + texte, jamais d'emoji
 * (règle du CLAUDE.md). Zone de tap de 44 px, contour visible au clavier, couleurs à contraste ≥ 4,5:1.
 * `iconOnly` : le texte devient l'aria-label et l'infobulle (pour les lignes très denses).
 */
type Tone = 'blue' | 'red' | 'gray' | 'green' | 'amber' | 'whatsapp';

const tones: Record<Tone, string> = {
  blue: 'bg-blue-50 text-blue-700 hover:bg-blue-100 focus-visible:ring-blue-600',
  red: 'bg-red-50 text-red-700 hover:bg-red-100 focus-visible:ring-red-600',
  gray: 'bg-gray-100 text-gray-700 hover:bg-gray-200 focus-visible:ring-gray-500',
  green: 'bg-green-50 text-green-700 hover:bg-green-100 focus-visible:ring-green-600',
  amber: 'bg-amber-50 text-amber-800 hover:bg-amber-100 focus-visible:ring-amber-600',
  whatsapp: 'bg-[#25D366] text-gray-900 hover:brightness-95 focus-visible:ring-green-700',
};

export default function ActionButton({
  icon: Icon,
  label,
  tone = 'gray',
  iconOnly = false,
  className = '',
  ...props
}: {
  icon: LucideIcon;
  label: string;
  tone?: Tone;
  iconOnly?: boolean;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={iconOnly ? label : undefined}
      title={iconOnly ? label : undefined}
      className={`inline-flex min-h-11 ${iconOnly ? 'min-w-11 justify-center' : 'px-3'} items-center gap-1.5 rounded-xl text-xs font-bold transition-colors duration-150 active:scale-95 motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed ${tones[tone]} ${className}`}
      {...props}
    >
      <Icon aria-hidden="true" className="h-[18px] w-[18px] shrink-0" strokeWidth={2.25} />
      {!iconOnly && <span>{label}</span>}
    </button>
  );
}
