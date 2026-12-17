import { KeyRound, MessageCircle, PackageSearch, Wallet } from 'lucide-react';
import { usePaymentMethods } from '../hooks/usePaymentMethods';

/**
 * Réassurance : uniquement des engagements vérifiables dans le fonctionnement du site
 * (code de livraison, suivi, moyens de paiement activés, contact WhatsApp). Pas de chiffres,
 * de délais ni d'avis clients non vérifiés.
 */
export default function TrustSection({ onOpenTracker }: { onOpenTracker: () => void }) {
  const methods = usePaymentMethods();
  const paymentText = methods.length
    ? methods.map((m) => m.label).join(', ')
    : 'Les moyens de paiement disponibles sont proposés au moment de la commande.';

  const items = [
    {
      Icon: KeyRound,
      title: 'Livraison sécurisée par code',
      text: 'Chaque commande reçoit un code de livraison que vous donnez au livreur à la réception.',
    },
    {
      Icon: PackageSearch,
      title: 'Suivi de votre commande',
      text: 'Retrouvez l’état de votre commande à tout moment avec son numéro.',
      action: { label: 'Suivre ma commande', onClick: onOpenTracker },
    },
    {
      Icon: Wallet,
      title: 'Paiement au choix',
      text: paymentText,
    },
    {
      Icon: MessageCircle,
      title: 'Un service client joignable',
      text: 'Par WhatsApp ou par téléphone au +223 84 00 72 00.',
    },
  ];

  return (
    <section aria-labelledby="trust-title" className="bg-[#e8efc1] py-12 sm:py-16">
      <div className="lumoo-container">
        <h2 id="trust-title" className="text-h2 font-extrabold tracking-tight text-ink">
          Commander chez Lumoo, simplement
        </h2>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4 xl:gap-6">
          {items.map(({ Icon, title, text, action }) => (
            <li key={title} className="flex flex-col gap-3 rounded-[16px] border border-line bg-white p-5 sm:p-6">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-primary">
                <Icon aria-hidden="true" className="h-6 w-6" />
              </span>
              <h3 className="text-lg font-bold text-ink">{title}</h3>
              <p className="text-[0.9375rem] leading-relaxed text-ink-soft">{text}</p>
              {action && (
                <button
                  type="button"
                  onClick={action.onClick}
                  className="mt-auto inline-flex min-h-11 w-fit cursor-pointer items-center rounded-[12px] text-[0.9375rem] font-bold text-primary underline decoration-brand-lime decoration-2 underline-offset-4 transition-colors duration-200 hover:text-primary-hover"
                >
                  {action.label}
                </button>
              )}
              {title === 'Paiement au choix' && methods.length > 0 && (
                <div className="mt-auto flex flex-wrap gap-2" aria-hidden="true">
                  {methods.map(({ id, Logo }) => (
                    <Logo key={id} className="h-9 w-9" />
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
