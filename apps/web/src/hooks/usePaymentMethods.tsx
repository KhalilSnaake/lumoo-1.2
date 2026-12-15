import { useEffect, useState, type JSX } from 'react';
import { apiGetPaymentMethods, type PaymentMethod, type PaymentMethodConfig } from '@lumoo/core';
import { CashLogo, MoovMoneyLogo, OnlinePayLogo, OrangeMoneyLogo, WaveLogo } from '../components/PaymentLogos';

const LOGOS: Record<PaymentMethod, (props: { className?: string }) => JSX.Element> = {
  orange_money: OrangeMoneyLogo,
  moov_money: MoovMoneyLogo,
  wave: WaveLogo,
  livraison: CashLogo,
  ngpay: OnlinePayLogo,
};

export interface PublicPaymentMethod {
  id: PaymentMethod;
  label: string;
  Logo: (props: { className?: string }) => JSX.Element;
}

/**
 * Moyens de paiement réellement activés dans l'admin (API /payment-methods), pour la vitrine
 * (réassurance, pied de page). Liste vide tant que l'API n'a pas répondu ou en cas d'erreur :
 * on n'affiche jamais un moyen de paiement non confirmé.
 */
export function usePaymentMethods(): PublicPaymentMethod[] {
  const [methods, setMethods] = useState<PaymentMethodConfig[]>([]);
  useEffect(() => {
    let alive = true;
    apiGetPaymentMethods().then((list) => alive && setMethods(list));
    return () => {
      alive = false;
    };
  }, []);
  return methods
    .filter((m) => m.enabled && LOGOS[m.id])
    .map((m) => ({ id: m.id, label: m.label, Logo: LOGOS[m.id] }));
}
