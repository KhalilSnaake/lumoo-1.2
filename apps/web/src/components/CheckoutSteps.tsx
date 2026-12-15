import { Check } from 'lucide-react';
import { cn } from '../utils/cn';

const STEPS = ['Panier', 'Livraison', 'Paiement', 'Confirmation'] as const;
export type CheckoutStep = (typeof STEPS)[number];

/** Indicateur de progression de la commande : Panier → Livraison → Paiement → Confirmation. */
export default function CheckoutSteps({ current, className }: { current: CheckoutStep; className?: string }) {
  const index = STEPS.indexOf(current);
  return (
    <ol aria-label="Étapes de la commande" className={cn('flex items-start', className)}>
      {STEPS.map((label, i) => {
        const done = i < index;
        const active = i === index;
        return (
          <li key={label} aria-current={active ? 'step' : undefined} className="relative flex flex-1 flex-col items-center gap-1.5 text-center">
            {i > 0 && (
              <span
                aria-hidden="true"
                className={cn('absolute right-1/2 top-[13px] h-0.5 w-full', i <= index ? 'bg-primary' : 'bg-line')}
              />
            )}
            <span
              className={cn(
                'relative z-10 flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold',
                done && 'bg-primary text-white',
                active && 'bg-primary text-white ring-4 ring-primary/15',
                !done && !active && 'border border-line bg-white text-ink-soft',
              )}
            >
              {done ? <Check aria-hidden="true" className="h-4 w-4" strokeWidth={3} /> : i + 1}
            </span>
            <span className={cn('text-xs font-semibold', active ? 'text-ink' : 'text-ink-soft')}>
              {label}
              {done && <span className="sr-only"> (terminé)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
