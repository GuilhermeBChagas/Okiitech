'use client';

import {
  CheckCircle2,
  CreditCard,
  Lock,
  Package,
  QrCode,
  Search,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { useLocalCart } from '@/features/storefront/hooks/use-local-cart';
import { readLastZipCode, writeLastZipCode } from '@/features/storefront/lib/local-cart';
import type { FlatPackDimensions, ShippingQuoteOption } from '@/lib/shipping/types';
import { quoteCartShipping, submitCheckoutOrder } from '../services/checkout-api';
import { LEGAL_TERMS_TEXT } from '../types';

export interface CheckoutClientProps {
  defaultRecipientName: string;
  pixDiscountPercent: number;
}

export function CheckoutClient({ defaultRecipientName, pixDiscountPercent }: CheckoutClientProps) {
  const router = useRouter();
  const { items, subtotalBrl, clearCart } = useLocalCart();

  const [recipientName, setRecipientName] = useState(defaultRecipientName);
  const [zipCode, setZipCode] = useState('');

  useEffect(() => {
    setZipCode((prev) => prev || readLastZipCode());
  }, []);
  const [street, setStreet] = useState('');
  const [number, setNumber] = useState('');
  const [complement, setComplement] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [city, setCity] = useState('');
  const [stateUf, setStateUf] = useState('');

  const [isQuoting, setIsQuoting] = useState(false);
  const [shippingProvider, setShippingProvider] = useState<'simulator' | 'melhor-envio' | null>(
    null,
  );
  const [packageInfo, setPackageInfo] = useState<FlatPackDimensions | null>(null);
  const [shippingOptions, setShippingOptions] = useState<ShippingQuoteOption[]>([]);
  const [selectedShippingId, setSelectedShippingId] = useState('');

  const [paymentMethod, setPaymentMethod] = useState<'pix' | 'credit_card'>('pix');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const runShippingQuote = useCallback(
    async (cleanCep: string) => {
      if (cleanCep.length !== 8 || items.length === 0) return;
      setIsQuoting(true);
      try {
        const res = await quoteCartShipping(cleanCep, items);
        setShippingProvider(res.provider);
        setPackageInfo(res.packageInfo);
        setShippingOptions(res.options);
        setSelectedShippingId(res.options[0]?.id ?? '');
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Erro ao cotar frete.');
      } finally {
        setIsQuoting(false);
      }
    },
    [items],
  );

  useEffect(() => {
    const digits = zipCode.replace(/\D/g, '');
    if (digits.length === 8 && items.length > 0 && shippingOptions.length === 0) {
      void runShippingQuote(digits);
    }
  }, [zipCode, items.length, shippingOptions.length, runShippingQuote]);

  const handleLookupCep = async () => {
    const digits = zipCode.replace(/\D/g, '');
    if (digits.length !== 8) {
      toast.error('Informe um CEP com 8 dígitos.');
      return;
    }

    await runShippingQuote(digits);
    try {
      const viaCepRes = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
      if (viaCepRes.ok) {
        const addr = (await viaCepRes.json()) as {
          erro?: boolean;
          logradouro?: string;
          bairro?: string;
          localidade?: string;
          uf?: string;
        };
        if (!addr.erro) {
          if (addr.logradouro) setStreet(addr.logradouro);
          if (addr.bairro) setNeighborhood(addr.bairro);
          if (addr.localidade) setCity(addr.localidade);
          if (addr.uf) setStateUf(addr.uf);
        }
      }
    } catch {
      // Sem internet ou bloqueio ViaCEP: usuário preenche manualmente
    }
  };

  if (items.length === 0) {
    return (
      <EmptyState
        icon={<ShoppingBag className="size-8" />}
        title="Sua sacola está vazia"
        description="Adicione uma embalagem personalizada antes de seguir para o checkout."
        action={
          <Link
            href="/estudio/tampa-articulada"
            className="inline-flex min-h-11 items-center rounded-xl bg-ink px-5 text-sm font-bold text-white transition-colors hover:bg-ink-hover"
          >
            Personalizar Caixa
          </Link>
        }
      />
    );
  }

  const selectedShipping = shippingOptions.find((o) => o.id === selectedShippingId) ?? null;
  const shippingCostBrl = selectedShipping?.priceBrl ?? 0;
  const discountBrl =
    paymentMethod === 'pix' ? Number(((subtotalBrl * pixDiscountPercent) / 100).toFixed(2)) : 0;
  const totalBrl = Number(Math.max(0.5, subtotalBrl - discountBrl + shippingCostBrl).toFixed(2));

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedShipping) {
      toast.error('Calcule e selecione uma opção de frete.');
      return;
    }
    if (!termsAccepted) {
      toast.error('Marque a confirmação obrigatória de medidas e personalização.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await submitCheckoutOrder({
        items,
        shippingAddress: {
          recipientName,
          zipCode,
          street,
          number,
          complement,
          neighborhood,
          city,
          state: stateUf,
        },
        shippingOptionId: selectedShipping.id,
        paymentMethod,
        termsAccepted,
      });

      clearCart();
      toast.success(`Pedido #${res.orderId} criado! Redirecionando para pagamento...`);
      router.push(`/checkout/pedido/${res.orderId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Falha ao finalizar checkout.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <nav
        aria-label="Etapas do pedido"
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-surface px-4 py-3 text-xs font-bold"
      >
        <span className="inline-flex items-center gap-1.5 text-status-ok-fg">
          <CheckCircle2 className="size-4" />
          1. Personalização
        </span>
        <span className="text-muted">/</span>
        <span className="inline-flex items-center gap-1.5 text-status-ok-fg">
          <CheckCircle2 className="size-4" />
          2. Sacola
        </span>
        <span className="text-muted">/</span>
        <span className="inline-flex items-center gap-1.5 text-ink">
          <span className="grid size-4 place-items-center rounded-full bg-ink text-[10px] text-white">
            3
          </span>
          Entrega e Pagamento
        </span>
      </nav>

      <form
        onSubmit={handleSubmit}
        className="grid gap-6 lg:grid-cols-[1.35fr_0.9fr] lg:items-start"
      >
        <div className="space-y-5">
          {/* 1. ENDEREÇO DE ENTREGA */}
          <Card>
            <CardHeader>
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-muted">
                1. Endereço de Entrega
              </h2>
            </CardHeader>
            <CardContent className="space-y-3">
              <Input
                label="Nome do destinatário"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                required
              />

              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <Input
                    label="CEP"
                    placeholder="01310-100"
                    value={zipCode}
                    onChange={(e) => {
                      setZipCode(e.target.value);
                      writeLastZipCode(e.target.value);
                      setShippingOptions([]);
                      setSelectedShippingId('');
                    }}
                    maxLength={9}
                    required
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  isLoading={isQuoting}
                  onClick={handleLookupCep}
                >
                  <Search className="size-4" />
                  Buscar & Cotar
                </Button>
              </div>

              <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
                <Input
                  label="Rua / Avenida"
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  required
                />
                <Input
                  label="Número"
                  value={number}
                  onChange={(e) => setNumber(e.target.value)}
                  required
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="Complemento (opcional)"
                  value={complement}
                  onChange={(e) => setComplement(e.target.value)}
                />
                <Input
                  label="Bairro"
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  required
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-[1fr_100px]">
                <Input
                  label="Cidade"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  required
                />
                <Input
                  label="UF"
                  placeholder="SP"
                  maxLength={2}
                  value={stateUf}
                  onChange={(e) => setStateUf(e.target.value.toUpperCase())}
                  required
                />
              </div>
            </CardContent>
          </Card>

          {/* 2. FRETE DESMONTADO */}
          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-muted">
                <Truck className="size-4 text-kraft" />
                2. Frete Desmontado (Flat-Pack)
              </h2>
              {shippingProvider &&
              (process.env.NODE_ENV !== 'production' || shippingProvider !== 'simulator') ? (
                <Badge variant={shippingProvider === 'simulator' ? 'kraft' : 'ok'}>
                  {shippingProvider === 'simulator' ? 'Simulador Local' : 'Melhor Envio'}
                </Badge>
              ) : null}
            </CardHeader>
            <CardContent className="space-y-3">
              {packageInfo ? (
                <div className="flex items-center gap-2 rounded-xl bg-bg px-3 py-2 text-xs text-muted">
                  <Package className="size-4 shrink-0 text-kraft" />
                  <span>
                    Caixa de envio desmontada:{' '}
                    <strong>
                      {packageInfo.widthCm}×{packageInfo.lengthCm}×{packageInfo.heightCm} cm
                    </strong>{' '}
                    • <strong>{packageInfo.weightKg.toFixed(2)} kg</strong>
                  </span>
                </div>
              ) : null}

              {shippingOptions.length === 0 ? (
                <p className="text-xs text-muted">
                  Informe o CEP acima e clique em <strong>Buscar & Cotar</strong> para calcular o
                  frete.
                </p>
              ) : (
                <div className="space-y-2">
                  {shippingOptions.map((opt) => {
                    const isSelected = opt.id === selectedShippingId;
                    return (
                      <label
                        key={opt.id}
                        className={`flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-2xl border-2 px-4 py-2.5 transition-colors ${
                          isSelected
                            ? 'border-ink bg-kraft-soft/50'
                            : 'border-border bg-surface hover:border-kraft'
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          <input
                            type="radio"
                            name="shippingOption"
                            value={opt.id}
                            checked={isSelected}
                            onChange={() => setSelectedShippingId(opt.id)}
                            className="size-4 accent-ink"
                          />
                          <span>
                            <strong className="block text-sm text-ink">{opt.serviceName}</strong>
                            <small className="text-xs text-muted">
                              Entrega estimada em {opt.deliveryDays} dia(s) úteis
                            </small>
                          </span>
                        </span>
                        <strong className="text-sm text-ink">
                          R$ {opt.priceBrl.toFixed(2).replace('.', ',')}
                        </strong>
                      </label>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* 3. FORMA DE PAGAMENTO */}
          <Card>
            <CardHeader>
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-muted">
                3. Forma de Pagamento
              </h2>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('pix')}
                className={`flex min-h-16 items-center gap-3 rounded-2xl border-2 p-3.5 text-left transition-colors cursor-pointer ${
                  paymentMethod === 'pix'
                    ? 'border-ink bg-kraft-soft/50'
                    : 'border-border bg-surface hover:border-kraft'
                }`}
              >
                <QrCode className="size-5 shrink-0 text-cta" />
                <div>
                  <div className="flex items-center gap-2 text-sm font-extrabold text-ink">
                    <span>Pix</span>
                    <Badge variant="ok">-{pixDiscountPercent}% OFF</Badge>
                  </div>
                  <div className="text-xs text-muted">Aprovação imediata • Produção priorizada</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('credit_card')}
                className={`flex min-h-16 items-center gap-3 rounded-2xl border-2 p-3.5 text-left transition-colors cursor-pointer ${
                  paymentMethod === 'credit_card'
                    ? 'border-ink bg-kraft-soft/50'
                    : 'border-border bg-surface hover:border-kraft'
                }`}
              >
                <CreditCard className="size-5 shrink-0 text-kraft" />
                <div>
                  <div className="text-sm font-extrabold text-ink">Cartão de Crédito</div>
                  <div className="text-xs text-muted">Pagamento seguro em até 12x</div>
                </div>
              </button>
            </CardContent>
          </Card>

          {/* 4. TERMO LEGAL OBRIGATÓRIO */}
          <Card>
            <CardContent className="py-4">
              <label className="flex min-h-11 cursor-pointer items-start gap-3 text-xs leading-relaxed text-ink">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(e) => setTermsAccepted(e.target.checked)}
                  className="mt-0.5 size-5 shrink-0 accent-ink"
                  required
                />
                <span className="font-semibold">{LEGAL_TERMS_TEXT}</span>
              </label>
            </CardContent>
          </Card>
        </div>

        {/* RESUMO DO PEDIDO */}
        <Card className="lg:sticky lg:top-24">
          <CardHeader>
            <h2 className="text-base font-extrabold text-ink">Resumo do Pedido</h2>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2.5 text-xs">
              {items.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    {item.thumbnailDataUrl ? (
                      // biome-ignore lint/performance/noImgElement: miniatura base64 local da prévia 3D
                      <img
                        src={item.thumbnailDataUrl}
                        alt={item.modelName}
                        className="size-11 shrink-0 rounded-lg border border-border bg-kraft-soft object-contain"
                      />
                    ) : (
                      <div className="grid size-11 shrink-0 place-items-center rounded-lg border border-border bg-kraft-soft text-kraft-deep">
                        <Package className="size-4" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="truncate font-bold text-ink">
                        {item.qty}× {item.modelName}
                      </div>
                      <div className="truncate text-[11px] text-muted">
                        {item.materialName} • {item.widthCm}×{item.depthCm}×{item.heightCm} cm
                      </div>
                    </div>
                  </div>
                  <strong className="shrink-0 text-ink">
                    R$ {item.totalBrl.toFixed(2).replace('.', ',')}
                  </strong>
                </div>
              ))}
            </div>

            <div className="space-y-1.5 border-t border-border pt-3 text-xs">
              <div className="flex justify-between text-muted">
                <span>Subtotal</span>
                <span>R$ {subtotalBrl.toFixed(2).replace('.', ',')}</span>
              </div>
              {discountBrl > 0 ? (
                <div className="flex justify-between font-bold text-cta">
                  <span>Desconto Pix ({pixDiscountPercent}%)</span>
                  <span>− R$ {discountBrl.toFixed(2).replace('.', ',')}</span>
                </div>
              ) : null}
              <div className="flex justify-between text-muted">
                <span>Frete ({selectedShipping?.serviceName ?? 'a calcular'})</span>
                <span>
                  {selectedShipping ? `R$ ${shippingCostBrl.toFixed(2).replace('.', ',')}` : '—'}
                </span>
              </div>
              <div className="flex justify-between border-t border-border pt-2 text-lg font-extrabold text-ink">
                <span>Total</span>
                <span>R$ {totalBrl.toFixed(2).replace('.', ',')}</span>
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              isFullWidth
              isLoading={isSubmitting}
              disabled={!selectedShipping || !termsAccepted}
            >
              <CheckCircle2 className="size-4" />
              Confirmar e Pagar
            </Button>

            <p className="flex items-center justify-center gap-1.5 text-[11px] text-muted">
              <Lock className="size-3.5" />
              Preços e medidas recalculados com segurança no servidor.
            </p>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
CheckoutClient.displayName = 'CheckoutClient';
