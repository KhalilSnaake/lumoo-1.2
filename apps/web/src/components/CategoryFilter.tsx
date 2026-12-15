import { cn } from '../utils/cn';

export type CategoryKey = 'all' | number;

export interface CategoryChip {
  key: CategoryKey;
  label: string;
  count: number;
}

interface CategoryFilterProps {
  chips: CategoryChip[];
  value: CategoryKey;
  onChange: (key: CategoryKey) => void;
  loading?: boolean;
}

/**
 * Puces de catégories (venues de l'API). Défilement horizontal sur mobile, retour à la ligne
 * au-delà. La puce active : fond vert forêt, texte blanc.
 */
export default function CategoryFilter({ chips, value, onChange, loading = false }: CategoryFilterProps) {
  return (
    <div
      role="group"
      aria-label="Filtrer par catégorie"
      className="hide-scrollbar relative -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0"
    >
      {chips.map(({ key, label, count }) => {
        const active = value === key;
        return (
          <button
            key={String(key)}
            type="button"
            onClick={() => onChange(key)}
            aria-pressed={active}
            className={cn(
              'relative inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full px-4 text-[0.9375rem] font-semibold',
              'transition-colors duration-200',
              active
                ? 'bg-primary text-white'
                : 'border border-line bg-cream text-primary hover:border-primary/30 hover:bg-primary-soft',
            )}
          >
            {label}
            {loading ? (
              <span aria-hidden="true" className="skeleton inline-block h-3 w-4 rounded-full" />
            ) : (
              <span className={cn('text-xs font-bold tabular-nums', active ? 'text-white/80' : 'text-ink-soft')}>
                <span className="sr-only">(</span>
                {count}
                <span className="sr-only"> produits)</span>
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
