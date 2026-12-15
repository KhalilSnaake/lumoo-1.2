// Actions d'une commande (statut, livreur) et sa fiche : partagées par l'onglet Commandes et le tableau de bord.
import { useState } from 'react';
import { apiUpdateOrder, apiUpdateOrderStatus, errorMessage, useAuth, useOrders } from '@lumoo/core';
import type { Order, OrderStatus } from '@lumoo/core';
import { useToast } from '../../context/ToastContext';
import { useConfirm, useConsole } from './console';
import OrderDrawer from './OrderDrawer';
import { statusLabels } from './shared';

export function useOrderActions(onChange?: () => void) {
  const { users } = useAuth();
  const { refreshOrders } = useOrders();
  const { refreshStats } = useConsole();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [selected, setSelected] = useState<Order | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const livreurs = users.filter((u) => u.role === 'livreur');

  /** Après toute modification : liste, compteurs du menu et tableau de bord à jour. */
  const afterChange = (updated?: Order | null) => {
    setSelected((s) => (s && updated && s.id === updated.id ? updated : s));
    onChange?.();
    refreshStats();
    refreshOrders();
  };

  const changeStatus = async (order: Order, status: OrderStatus) => {
    if (busyId) return;
    if (status === 'en_livraison' && !order.livreurId) {
      showToast("Choisissez d'abord un livreur.", 'error');
      setSelected(order);
      return;
    }
    if (status === 'annulee' && !(await confirm({ title: 'Annuler cette commande ?', message: 'Elle ne comptera plus dans les ventes. Le client reçoit une notification s\'il a un compte ; sinon, prévenez-le sur WhatsApp.', confirmLabel: 'Annuler la commande', danger: true }))) return;
    if (status === 'livree' && !(await confirm({ title: 'Marquer la commande comme livrée ?', message: 'Une commande livrée ne peut plus changer de statut. Normalement, le livreur la termine lui-même avec le code du client.', confirmLabel: 'Marquer livrée' }))) return;
    setBusyId(order.id);
    try {
      const updated = await apiUpdateOrderStatus(order.id, status);
      showToast(`Commande ${statusLabels[status].label.toLowerCase()}.`);
      afterChange(updated);
    } catch (err) {
      showToast(errorMessage(err, "Le statut n'a pas pu être modifié."), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const assign = async (order: Order, id: string) => {
    if (busyId) return;
    setBusyId(order.id);
    try {
      // '' = retirer le livreur (envoyé à l'API comme livreur_id: null).
      const updated = await apiUpdateOrder(order.id, { livreurId: id });
      showToast(id ? 'Livreur assigné.' : 'Livreur retiré.');
      afterChange(updated);
    } catch (err) {
      showToast(errorMessage(err, "Le livreur n'a pas pu être modifié."), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const drawer = selected && (
    <OrderDrawer
      order={selected}
      livreurs={livreurs}
      busy={busyId === selected.id}
      onClose={() => setSelected(null)}
      onStatus={(s) => void changeStatus(selected, s)}
      onAssign={(id) => void assign(selected, id)}
      onChanged={afterChange}
      onDeleted={() => { setSelected(null); afterChange(); }}
    />
  );

  return { livreurs, busyId, openOrder: setSelected, changeStatus, drawer };
}
