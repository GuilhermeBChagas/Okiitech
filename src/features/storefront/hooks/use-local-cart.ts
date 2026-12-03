'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  CART_OPEN_EVENT,
  CART_UPDATED_EVENT,
  getCartItemSignature,
  type LocalCartItem,
  readLocalCart,
  recalculateCartItem,
  writeLocalCart,
} from '../lib/local-cart';

export interface AddCartItemOptions {
  replaceId?: string;
}

/**
 * Hook reativo compartilhado para a sacola local v2 com deduplicação,
 * recálculo automático de desconto progressivo e abertura do drawer.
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

  const addItem = useCallback((item: LocalCartItem, options: AddCartItemOptions = {}) => {
    const current = readLocalCart();

    if (options.replaceId) {
      const hasTarget = current.some((existing) => existing.id === options.replaceId);
      const next = hasTarget
        ? current.map((existing) =>
            existing.id === options.replaceId ? { ...item, id: options.replaceId } : existing,
          )
        : [item, ...current];
      writeLocalCart(next);
      setItems(next);
      return;
    }

    const incomingSig = getCartItemSignature(item);
    const matchIndex = current.findIndex(
      (existing) => getCartItemSignature(existing) === incomingSig,
    );

    if (matchIndex >= 0) {
      const existing = current[matchIndex]!;
      const merged = recalculateCartItem(
        {
          ...existing,
          thumbnailDataUrl: item.thumbnailDataUrl ?? existing.thumbnailDataUrl,
        },
        existing.qty + item.qty,
      );
      const next = current.map((entry, idx) => (idx === matchIndex ? merged : entry));
      writeLocalCart(next);
      setItems(next);
      return;
    }

    const next = [item, ...current];
    writeLocalCart(next);
    setItems(next);
  }, []);

  const updateItem = useCallback((id: string, patch: Partial<LocalCartItem>) => {
    const next = readLocalCart().map((item) => (item.id === id ? { ...item, ...patch } : item));
    writeLocalCart(next);
    setItems(next);
  }, []);

  const updateItemQty = useCallback((id: string, nextQty: number) => {
    const next = readLocalCart().map((item) =>
      item.id === id ? recalculateCartItem(item, nextQty) : item,
    );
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

  const openCartDrawer = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(CART_OPEN_EVENT));
    }
  }, []);

  const subtotalBrl = items.reduce((acc, i) => acc + i.totalBrl, 0);
  const totalWeightKg = items.reduce((acc, i) => acc + i.weightKg, 0);
  const totalUnits = items.reduce((acc, i) => acc + i.qty, 0);

  return {
    items,
    count: items.length,
    totalUnits,
    subtotalBrl,
    totalWeightKg,
    addItem,
    updateItem,
    updateItemQty,
    removeItem,
    clearCart,
    openCartDrawer,
  };
}
