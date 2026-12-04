'use client';

import { ArrowRight, Package, Pencil, ShoppingBag, Trash2, Truck } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { useLocalCart } from '@/features/storefront/hooks/use-local-cart';
import {
  calculatePixPrice,
  readLastZipCode,
  writeLastZipCode,
} from '@/features/storefront/lib/local-cart';
import type { FlatPackDimensions, ShippingQuoteOption } from '@/lib/shipping/types';
import { quoteCartShipping } from '../services/checkout-api';

export function CartPageClient() {
  const { items, subtotalBrl, totalWeightKg, updateItemQty, removeItem } = useLocalCart();
  const [zipCode, setZipCode] = useState('');
  const [isQuoting, setIsQuoting] = useState(false);
  const [shippingResult, setShippingResult] = useState<{
    provider: 'simulator' | 'melhor-envio';
    packageInfo: FlatPackDimensions;
    options: ShippingQuoteOption[];
  } | null>(null);

  useEffect(() => {
    setZipCode((prev) => prev || readLastZipCode());
  }, []);

  const handleChangeQty = (id: string, delta: number, currentQty: number) => {
    const item = items.find((i) => i.id === id);
    if (!item) return;
    const minQty = item.materialCode.startsWith('mdf') ? 1 : 10;
    const nextQty = Math.max(minQty, currentQty + delta);
    if (nextQty === currentQty) return;
    updateItemQty(id, nextQty);
    setShippingResult(null);
  };

  const handleQuoteShipping = async (event: React.FormEvent) => {
    event.preventDefault();
    if (items.length === 0) return;
    setIsQuoting(true);
    writeLastZipCode(zipCode);
    try {
      const res = await quoteCartShipping(zipCode, items);
      setShippingResult({
        provider: res.provider,
        packageInfo: res.packageInfo,
        options: res.options,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao cotar frete.');
    } finally {
      setIsQuoting(false);
    }
  };

  if (items.length === 0) {
    return (
      <EmptyState
        icon={<ShoppingBag className="size-8" />}
        title="Sua sacola está vazia"
        description="Escolha um modelo e personalize medidas livres em centímetros e gravação a laser no Estúdio 3D."
        action={
          <Link
            href="/estudio/tampa-articulada"
            className="inline-flex min-h-11 items-center rounded-xl bg-ink px-5 text-sm font-bold text-white transition-colors hover:bg-ink-hover"
          >
            Personalizar Minha Caixa
          </Link>
        }
      />
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.35fr_0.9fr] lg:items-start">
      <div className="space-y-3">
        {items.map((item) => (
          <Card key={item.id}>
            <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
              <div className="flex min-w-0 flex-1 items-center gap-3.5">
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

                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold text-ink">{item.modelName}</span>
                    <Link
                      href={`/estudio/${item.modelSlug}?edit=${encodeURIComponent(item.id)}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2 py-0.5 text-[11px] font-bold text-muted hover:border-ink hover:text-ink"
                    >
                      <Pencil className="size-3" />
                      Editar
                    </Link>
                  </div>
                  <div className="text-xs text-muted">
                    {item.materialName} • {item.widthCm} × {item.depthCm} × {item.heightCm} cm
                  </div>
                  <div className="text-xs text-muted">
                    {item.customization.layers.length} camada(s) gravada(s)
                    {item.textSummary ? ` • "${item.textSummary}"` : ''}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center rounded-xl border border-border bg-bg">
                  <button
                    type="button"
                    onClick={() =>
                      handleChangeQty(
                        item.id,
                        item.materialCode.startsWith('mdf') ? -1 : -5,
                        item.qty,
                      )
                    }
                    aria-label="Diminuir quantidade"
                    className="grid min-h-11 min-w-10 place-items-center text-sm font-bold text-ink cursor-pointer"
                  >
                    −
                  </button>
                  <span className="px-2 text-xs font-extrabold text-ink">{item.qty} un</span>
                  <button
                    type="button"
                    onClick={() =>
                      handleChangeQty(
                        item.id,
                        item.materialCode.startsWith('mdf') ? 1 : 5,
                        item.qty,
                      )
                    }
                    aria-label="Aumentar quantidade"
                    className="grid min-h-11 min-w-10 place-items-center text-sm font-bold text-ink cursor-pointer"
                  >
                    +
                  </button>
                </div>

                <div className="min-w-24 text-right">
                  <div className="text-sm font-extrabold text-ink">
                    R$ {item.totalBrl.toFixed(2).replace('.', ',')}
                  </div>
                  <div className="text-[11px] text-muted">
                    R$ {item.unitPriceBrl.toFixed(2).replace('.', ',')} / un
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    removeItem(item.id);
                    setShippingResult(null);
                  }}
                  aria-label="Remover item"
                  className="grid min-h-11 min-w-11 place-items-center rounded-xl border border-border text-muted hover:border-status-err-fg hover:text-status-err-fg cursor-pointer"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="lg:sticky lg:top-24">
        <CardHeader>
          <h2 className="text-base font-extrabold text-ink">Resumo & Frete Desmontado</h2>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleQuoteShipping} className="flex items-end gap-2">
            <div className="flex-1">
              <Input
                label="Calcular Frete (CEP)"
                placeholder="00000-000"
                value={zipCode}
                onChange={(e) => {
                  setZipCode(e.target.value);
                  writeLastZipCode(e.target.value);
                }}
                maxLength={9}
              />
            </div>
            <Button type="submit" variant="outline" isLoading={isQuoting}>
              <Truck className="size-4" />
              Calcular
            </Button>
          </form>

          {shippingResult ? (
            <div className="space-y-2 rounded-2xl border border-border bg-bg p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-bold text-ink">
                  <Package className="size-3.5 text-kraft" />
                  Pacote desmontado: {shippingResult.packageInfo.widthCm}×
                  {shippingResult.packageInfo.lengthCm}×{shippingResult.packageInfo.heightCm} cm (
                  {shippingResult.packageInfo.weightKg.toFixed(2)} kg)
                </span>
                {process.env.NODE_ENV !== 'production' ||
                shippingResult.provider !== 'simulator' ? (
                  <Badge variant={shippingResult.provider === 'simulator' ? 'kraft' : 'ok'}>
                    {shippingResult.provider === 'simulator' ? 'Simulador Local' : 'Melhor Envio'}
                  </Badge>
                ) : null}
              </div>

              <div className="space-y-1.5 pt-1">
                {shippingResult.options.map((opt) => (
                  <div
                    key={opt.id}
                    className="flex items-center justify-between rounded-xl border border-border bg-surface px-3 py-2"
                  >
                    <div>
                      <div className="font-bold text-ink">{opt.serviceName}</div>
                      <div className="text-[11px] text-muted">
                        Prazo estimado: {opt.deliveryDays} dia(s) úteis
                      </div>
                    </div>
                    <strong className="text-ink">
                      R$ {opt.priceBrl.toFixed(2).replace('.', ',')}
                    </strong>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <div className="space-y-1.5 border-t border-border pt-3 text-xs">
            <div className="flex justify-between text-muted">
              <span>Peso total estimado (flat-pack)</span>
              <span>{totalWeightKg.toFixed(2)} kg</span>
            </div>
            <div className="flex justify-between text-base font-extrabold text-ink">
              <span>Subtotal</span>
              <span>R$ {subtotalBrl.toFixed(2).replace('.', ',')}</span>
            </div>
            <div className="flex justify-between text-xs font-bold text-cta">
              <span>No Pix (5% OFF)</span>
              <span>
                R$ {calculatePixPrice(subtotalBrl, 5).pixTotalBrl.toFixed(2).replace('.', ',')}
              </span>
            </div>
            <p className="text-[11px] text-muted">
              * Valores e desconto no Pix confirmados ao finalizar o pedido.
            </p>
          </div>

          <Link
            href="/checkout"
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-ink px-5 text-sm font-extrabold text-white transition-colors hover:bg-ink-hover"
          >
            <span>Ir para o Checkout</span>
            <ArrowRight className="size-4" />
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
CartPageClient.displayName = 'CartPageClient';
