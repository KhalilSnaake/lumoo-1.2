import { createContext, useContext, useState, useCallback, useEffect, useRef, type ReactNode } from 'react';
import type { CartItem, Product } from '../types';
import { getEffectiveProductPrice } from '../utils/pricing';
import { getConfig } from '../lib/config';

interface CartContextType {
  items: CartItem[];
  addToCart: (product: Product) => void;
  removeFromCart: (productId: number) => void;
  updateQuantity: (productId: number, quantity: number) => void;
  clearCart: () => void;
  totalItems: number;
  /** Total indicatif : le montant officiel est recalculé par l'API à la commande. */
  totalPrice: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  isCartBuilderOpen: boolean;
  setIsCartBuilderOpen: (open: boolean) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const CART_KEY = 'lumoo.cart';
const MAX_QUANTITY = 999;

// Le panier est sauvegardé sur l'appareil (storage injecté par initCore) : il survit à un
// rechargement de page ou à la fermeture de l'application.
export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCartBuilderOpen, setIsCartBuilderOpen] = useState(false);
  const restored = useRef(false);

  useEffect(() => {
    const storage = getConfig().storage;
    if (!storage) { restored.current = true; return; }
    storage.getItem(CART_KEY)
      .then((raw) => {
        if (!raw) return;
        const saved = JSON.parse(raw) as CartItem[];
        if (Array.isArray(saved)) {
          setItems(saved.filter((i) => i?.product?.id != null && Number.isInteger(i.quantity) && i.quantity > 0));
        }
      })
      .catch(() => { /* panier illisible : on repart d'un panier vide */ })
      .finally(() => { restored.current = true; });
  }, []);

  useEffect(() => {
    const storage = getConfig().storage;
    if (!storage || !restored.current) return;
    void storage.setItem(CART_KEY, JSON.stringify(items)).catch(() => undefined);
  }, [items]);

  const addToCart = useCallback((product: Product) => {
    setItems((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: Math.min(item.quantity + 1, MAX_QUANTITY) }
            : item,
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  }, []);

  const removeFromCart = useCallback((productId: number) => {
    setItems((prev) => prev.filter((item) => item.product.id !== productId));
  }, []);

  const updateQuantity = useCallback((productId: number, quantity: number) => {
    const q = Math.floor(quantity);
    if (!Number.isFinite(q) || q <= 0) {
      setItems((prev) => prev.filter((item) => item.product.id !== productId));
    } else {
      setItems((prev) =>
        prev.map((item) => (item.product.id === productId ? { ...item, quantity: Math.min(q, MAX_QUANTITY) } : item)),
      );
    }
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = items.reduce((sum, item) => sum + getEffectiveProductPrice(item.product) * item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items, addToCart, removeFromCart, updateQuantity, clearCart, totalItems, totalPrice,
        isCartOpen, setIsCartOpen, isCartBuilderOpen, setIsCartBuilderOpen,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used within a CartProvider');
  return context;
}
