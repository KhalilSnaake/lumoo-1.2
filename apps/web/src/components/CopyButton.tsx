import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useToast } from '../context/ToastContext';

/**
 * Icône « copier » à placer à droite d'un numéro de commande ou d'un code (zone de 44 × 44).
 * Après la copie, l'icône devient une coche pendant 2 s, et un message le confirme.
 * Le clic ne remonte pas : le bouton peut vivre dans une carte cliquable.
 */
export default function CopyButton({
  value,
  label,
  className = 'text-gray-600 hover:bg-gray-100',
  size = 18,
}: {
  value: string;
  /** Ce qui est copié (nom masculin) : « numéro de commande », « code de livraison ». */
  label: string;
  /** Couleur de l'icône et du survol (classes Tailwind). */
  className?: string;
  size?: number;
}) {
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const name = label.charAt(0).toUpperCase() + label.slice(1);

  const copy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      showToast(`${name} copié.`);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast(`Impossible de copier le ${label}.`, 'error');
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? `${name} copié` : `Copier le ${label}`}
      title={`Copier le ${label}`}
      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 ${className}`}
    >
      {copied ? <Check size={size} aria-hidden="true" /> : <Copy size={size} aria-hidden="true" />}
    </button>
  );
}
