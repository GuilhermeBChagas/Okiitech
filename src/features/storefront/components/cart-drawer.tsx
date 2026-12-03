'use client';

import { Minus, Package, Pencil, Plus, ShoppingBag, Trash2, Truck, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button, buttonVariants } from '@/components/ui/button';
import { quoteCartShipping } from '@/features/checkout/services/checkout-api';
import { useLocalCart } from '../hooks/use-local-cart';
import { calculatePixPrice, readLastZipCode, writeLastZipCode } from '../lib/local-cart';

export interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CartDrawer({ isOpen, onClose }: CartDrawerProps) {
  const { items, subtotalBrl, totalWeightKg, updateItemQty, removeItem } = useLocalCart();
  const [zipCode, setZipCode] = useState('');
  const [isQuoting, setIsQuoting] = useState(false);
  const [bestShipping, setBestShipping] = useState<{
    serviceName: string;
    priceBrl: number;
    deliveryDays: number;
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setZipCode((prev) => prev || readLastZipCode());
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleQuoteShipping = async (event: React.FormEvent) => {
    event.preventDefault();
    const digits = zipCode.replace(/\D/g, '');
    if (digits.length !== 8) {
      toast.error('Informe um CEP com 8 dígitos.');
      return;
    }
    if (items.length === 0) return;
    writeLastZipCode(zipCode);
    setIsQuoting(true);
    try {
      const res = await quoteCartShipping(digits, items);
      const sorted = [...res.options].sort((a, b) => a.priceBrl - b.priceBrl);
      const cheapest = sorted[0];
      if (cheapest) {
        setBestShipping({
          serviceName: cheapest.serviceName,
          priceBrl: cheapest.priceBrl,
          deliveryDays: cheapest.deliveryDays,
        });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao simular frete.');
    } finally {
      setIsQuoting(false);
    }
  };

  const { pixTotalBrl } = calculatePixPrice(subtotalBrl, 5);

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-end transition-[opacity,visibility] duration-250 ease-[var(--ease-drawer)] sm:items-stretch ${
        isOpen ? 'visible opacity-100' : 'pointer-events-none invisible opacity-0'
      }`}
      role="dialog"
      aria-modal="true"
      aria-hidden={!isOpen}
      aria-label="Sacola de embalagens"
    >
      <div
        className="absolute inset-0 bg-ink/45 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        className={`relative z-10 flex max-h-[92dvh] w-full flex-col rounded-t-3xl bg-surface shadow-2xl transition-transform duration-250 ease-[var(--ease-drawer)] sm:h-dvh sm:max-h-dvh sm:max-w-md sm:rounded-none ${
          isOpen
            ? 'translate-y-0 sm:translate-x-0'
            : 'translate-y-full sm:translate-x-full sm:translate-y-0'
        }`}
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2 font-extrabold text-ink">
            <ShoppingBag className="size-5 text-kraft" />
            <span>Sua Sacola ({items.length})</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar sacola"
            className="grid min-h-11 min-w-11 place-items-center rounded-xl text-muted transition-colors hover:bg-kraft-soft hover:text-ink active:scale-[0.97] cursor-pointer"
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
                className={buttonVariants({ variant: 'primary', className: 'mt-4' })}
              >
                Personalizar Embalagem →
              </Link>
            </div>
          ) : (
            items.map((item) => {
              const isMdf = item.materialCode.startsWith('mdf');
              const minQty = isMdf ? 1 : 10;
              const step = isMdf ? 1 : 5;

              return (
                <div
                  key={item.id}
                  className="flex gap-3.5 rounded-2xl border border-border bg-surface-subtle p-3.5"
                >
                  {item.thumbnailDataUrl ? (
                    // biome-ignore lint/performance/noImgElement: miniatura base64 local da prévia 3D
                    <img
                      src={item.thumbnailDataUrl}
                      alt={item.modelName}
                      className="size-20 shrink-0 rounded-xl border border-border bg-kraft-soft object-contain"
                    />
                  ) : (
                    <div className="grid size-20 shrink-0 place-items-center rounded-xl border border-border bg-kraft-soft text-kraft-deep">
                      <Package className="size-7" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <strong className="truncate text-sm font-bold text-ink">
                        {item.modelName}
                      </strong>
                      <div className="flex shrink-0 items-center gap-1">
                        <Link
                          href={`/estudio/${item.modelSlug}?edit=${encodeURIComponent(item.id)}`}
                          onClick={onClose}
                          aria-label={`Editar ${item.modelName}`}
                          title="Editar no Estúdio"
                          className="grid min-h-9 min-w-9 place-items-center rounded-lg text-muted transition-colors hover:bg-kraft-soft hover:text-ink"
                        >
                          <Pencil className="size-3.5" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            removeItem(item.id);
                            setBestShipping(null);
                          }}
                          aria-label="Remover item"
                          className="grid min-h-9 min-w-9 place-items-center rounded-lg text-muted transition-colors hover:bg-status-err-bg hover:text-status-err-fg active:scale-[0.97] cursor-pointer"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </div>

                    <p className="text-xs font-medium text-muted">
                      {item.materialName} • {item.widthCm}×{item.depthCm}×{item.heightCm} cm
                    </p>
                    {item.textSummary ? (
                      <p className="mt-0.5 truncate text-xs text-muted">“{item.textSummary}”</p>
                    ) : null}

                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <div className="inline-flex items-center rounded-lg border border-border bg-surface">
                        <button
                          type="button"
                          disabled={item.qty <= minQty}
                          onClick={() => {
                            updateItemQty(item.id, Math.max(minQty, item.qty - step));
                            setBestShipping(null);
                          }}
                          aria-label="Diminuir quantidade"
                          className="grid min-h-9 min-w-9 place-items-center text-ink transition-transform active:scale-[0.95] disabled:opacity-40 cursor-pointer"
                        >
                          <Minus className="size-3.5" />
                        </button>
                        <span className="px-2 text-xs font-extrabold text-ink">{item.qty} un</span>
                        <button
                          type="button"
                          onClick={() => {
                            updateItemQty(item.id, item.qty + step);
                            setBestShipping(null);
                          }}
                          aria-label="Aumentar quantidade"
                          className="grid min-h-9 min-w-9 place-items-center text-ink transition-transform active:scale-[0.95] cursor-pointer"
                        >
                          <Plus className="size-3.5" />
                        </button>
                      </div>

                      <div className="text-right">
                        <div className="text-sm font-extrabold text-ink">
                          R$ {item.totalBrl.toFixed(2).replace('.', ',')}
                        </div>
                        <div className="text-[11px] font-medium text-muted">
                          R$ {item.unitPriceBrl.toFixed(2).replace('.', ',')} / un
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {items.length > 0 ? (
          <div className="space-y-3 border-t border-border bg-surface-subtle p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <form onSubmit={handleQuoteShipping} className="flex items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                placeholder="Simular frete (CEP)"
                value={zipCode}
                onChange={(e) => {
                  setZipCode(e.target.value);
                  writeLastZipCode(e.target.value);
                  setBestShipping(null);
                }}
                maxLength={9}
                aria-label="CEP para simular frete"
                className="min-h-10 flex-1 rounded-xl border border-border bg-surface px-3 text-xs font-medium text-ink outline-none focus:border-ink"
              />
              <Button type="submit" variant="outline" size="sm" isLoading={isQuoting}>
                <Truck className="size-3.5" />
                {isQuoting ? 'Calculando...' : 'Frete'}
              </Button>
            </form>

            {bestShipping ? (
              <div className="flex items-center justify-between rounded-xl border border-border bg-surface px-3 py-2 text-xs">
                <span className="font-semibold text-muted">
                  {bestShipping.serviceName} ({bestShipping.deliveryDays} dias úteis)
                </span>
                <strong className="text-ink">
                  R$ {bestShipping.priceBrl.toFixed(2).replace('.', ',')}
                </strong>
              </div>
            ) : null}

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs text-muted">
                <span>Peso estimado (envio desmontado)</span>
                <span>{totalWeightKg.toFixed(2)} kg</span>
              </div>
              <div className="flex items-center justify-between text-base font-extrabold text-ink">
                <span>Subtotal</span>
                <span>R$ {subtotalBrl.toFixed(2).replace('.', ',')}</span>
              </div>
              <div className="flex items-center justify-between text-xs font-bold text-cta">
                <span>No Pix (5% OFF)</span>
                <span>R$ {pixTotalBrl.toFixed(2).replace('.', ',')}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/sacola"
                onClick={onClose}
                className={buttonVariants({ variant: 'outline', className: 'text-xs' })}
              >
                Ver Sacola
              </Link>
              <Link
                href="/checkout"
                onClick={onClose}
                className={buttonVariants({ variant: 'primary', className: 'text-xs' })}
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
