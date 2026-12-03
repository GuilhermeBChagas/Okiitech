'use client';

import { ShoppingBag, Trash2, X } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useLocalCart } from '../hooks/use-local-cart';

export interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CartDrawer({ isOpen, onClose }: CartDrawerProps) {
  const { items, subtotalBrl, totalWeightKg, removeItem } = useLocalCart();

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-end bg-ink/45 backdrop-blur-xs sm:items-stretch"
      role="dialog"
      aria-modal="true"
      aria-label="Sacola de embalagens"
    >
      <div className="flex max-h-[92dvh] w-full flex-col rounded-t-3xl bg-surface shadow-2xl sm:h-dvh sm:max-h-dvh sm:max-w-md sm:rounded-none">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2 font-extrabold text-ink">
            <ShoppingBag className="size-5 text-kraft" />
            <span>Sua Sacola ({items.length})</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar sacola"
            className="grid min-h-11 min-w-11 place-items-center rounded-xl text-muted hover:bg-kraft-soft hover:text-ink cursor-pointer"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {items.length === 0 ? (
            <div className="rounded-2xl border border-border bg-bg p-6 text-center">
              <p className="text-sm font-semibold text-muted">Sua sacola ainda está vazia.</p>
              <Link
                href="/estudio/tampa-articulada"
                onClick={onClose}
                className="mt-4 inline-block"
              >
                <Button variant="primary">Personalizar Embalagem →</Button>
              </Link>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="flex gap-3.5 rounded-2xl border border-border bg-surface-subtle p-3.5"
              >
                {item.thumbnailDataUrl ? (
                  <img
                    src={item.thumbnailDataUrl}
                    alt={item.modelName}
                    className="size-20 shrink-0 rounded-xl border border-border bg-kraft-soft object-contain"
                  />
                ) : (
                  <div className="grid size-20 shrink-0 place-items-center rounded-xl border border-border bg-kraft-soft text-2xl">
                    📦
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <strong className="truncate text-sm font-bold text-ink">
                      {item.modelName}
                    </strong>
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      aria-label="Remover item"
                      className="grid min-h-9 min-w-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-status-err-bg hover:text-status-err-fg cursor-pointer"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                  <p className="text-xs font-medium text-muted">
                    {item.materialName} • {item.widthCm}×{item.depthCm}×{item.heightCm} cm
                  </p>
                  {item.textSummary ? (
                    <p className="mt-0.5 truncate text-xs text-muted">“{item.textSummary}”</p>
                  ) : null}
                  <div className="mt-2 flex items-center justify-between text-xs font-bold text-ink">
                    <span>
                      {item.qty} un. × R$ {item.unitPriceBrl.toFixed(2).replace('.', ',')}
                    </span>
                    <span className="text-sm">R$ {item.totalBrl.toFixed(2).replace('.', ',')}</span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 ? (
          <div className="border-t border-border bg-surface-subtle p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <div className="flex items-center justify-between text-xs text-muted">
              <span>Peso estimado (desmontado)</span>
              <span>{totalWeightKg.toFixed(2)} kg</span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-base font-extrabold text-ink">
              <span>Subtotal</span>
              <span>R$ {subtotalBrl.toFixed(2).replace('.', ',')}</span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Link
                href="/sacola"
                onClick={onClose}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border bg-surface px-3 text-xs font-bold text-ink hover:border-ink"
              >
                Ver Sacola
              </Link>
              <Link
                href="/checkout"
                onClick={onClose}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-cta px-3 text-xs font-bold text-white hover:bg-cta-hover"
              >
                Finalizar Pedido →
              </Link>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
CartDrawer.displayName = 'CartDrawer';
