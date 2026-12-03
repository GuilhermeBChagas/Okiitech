'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  CART_UPDATED_EVENT,
  type LocalCartItem,
  readLocalCart,
  writeLocalCart,
} from '../lib/local-cart';

/**
 * Hook reativo compartilhado para a sacola local v2 (com suporte a Checkout).
 */
export function useLocalCart() {
  const [items, setItems] = useState<LocalCartItem[]>([]);

  useEffect(() => {
    setItems(readLocalCart());
    const sync = () => setItems(readLocalCart());
    window.addEventListener(CART_UPDATED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CART_UPDATED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const addItem = useCallback((item: LocalCartItem) => {
    const next = [item, ...readLocalCart()];
    writeLocalCart(next);
    setItems(next);
  }, []);

  const updateItem = useCallback((id: string, patch: Partial<LocalCartItem>) => {
    const next = readLocalCart().map((item) => (item.id === id ? { ...item, ...patch } : item));
    writeLocalCart(next);
    setItems(next);
  }, []);

  const removeItem = useCallback((id: string) => {
    const next = readLocalCart().filter((i) => i.id !== id);
    writeLocalCart(next);
    setItems(next);
  }, []);

  const clearCart = useCallback(() => {
    writeLocalCart([]);
    setItems([]);
  }, []);

  const subtotalBrl = items.reduce((acc, i) => acc + i.totalBrl, 0);
  const totalWeightKg = items.reduce((acc, i) => acc + i.weightKg, 0);

  return {
    items,
    count: items.length,
    subtotalBrl,
    totalWeightKg,
    addItem,
    updateItem,
    removeItem,
    clearCart,
  };
}
