import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react';
import type { Order, OrderStatus, CreateOrderInput, OrderContextType } from '../types';
import { apiCreateOrder, apiGetOrders } from '../services/api';
import { getAdminApi, requireAdminApi } from '../lib/adminRegistry';
import { useAuth } from './AuthContext';

const OrderContext = createContext<OrderContextType | undefined>(undefined);

export function OrderProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  // `true` dès le départ : l'écran montre le chargement au lieu d'un « aucune commande » trompeur.
  const [loading, setLoading] = useState(true);

  // Invité : aucune commande à charger (il suit sa commande par numéro).
  // Connecté : ses commandes. Admin dans la console : toutes les commandes.
  const refreshOrders = useCallback(async () => {
    if (!user) { setOrders([]); setLoading(false); return; }
    setLoading(true);
    try {
      setOrders(await (user.role === 'admin' && getAdminApi()?.getOrders || apiGetOrders)());
    } catch {
      // hors ligne : on garde la liste déjà affichée
    } finally {
      setLoading(false);
    }
  }, [user]);

  // Recharge à la connexion / déconnexion / changement de compte.
  useEffect(() => { void refreshOrders(); }, [refreshOrders]);

  const createOrder = useCallback(async (input: CreateOrderInput): Promise<Order> => {
    const order = await apiCreateOrder(input);
    if (user) setOrders((prev) => [order, ...prev]);
    return order;
  }, [user]);

  const updateOrderStatus = useCallback(async (orderId: string, status: OrderStatus) => {
    const updated = await requireAdminApi().updateOrderStatus(orderId, status);
    if (updated) setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
  }, []);

  const updateOrder = useCallback(async (orderId: string, updates: Partial<Omit<Order, 'id' | 'createdAt'>>) => {
    const updated = await requireAdminApi().updateOrder(orderId, updates);
    if (updated) setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
    return updated;
  }, []);

  const deleteOrder = useCallback(async (orderId: string) => {
    await requireAdminApi().deleteOrder(orderId);
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
  }, []);

  const getOrder = useCallback((orderId: string) => orders.find((o) => o.id === orderId), [orders]);

  return (
    <OrderContext.Provider value={{
      orders, loading, createOrder, updateOrderStatus, updateOrder, deleteOrder, getOrder, refreshOrders,
    }}>
      {children}
    </OrderContext.Provider>
  );
}

export function useOrders() {
  const context = useContext(OrderContext);
  if (!context) throw new Error('useOrders must be used within an OrderProvider');
  return context;
}
