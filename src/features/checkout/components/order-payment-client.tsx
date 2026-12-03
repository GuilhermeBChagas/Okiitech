'use client';

import {
  CheckCircle2,
  Copy,
  ExternalLink,
  FlaskConical,
  Package,
  QrCode,
  XCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { fetchOrderPaymentView, simulatePaymentWebhook } from '../services/checkout-api';
import type { OrderPaymentView } from '../types';

export interface OrderPaymentClientProps {
  initialOrder: OrderPaymentView;
  isSimulatorAllowed: boolean;
}

export function OrderPaymentClient({ initialOrder, isSimulatorAllowed }: OrderPaymentClientProps) {
  const [order, setOrder] = useState<OrderPaymentView>(initialOrder);
  const [isSimulating, setIsSimulating] = useState(false);

  const handleCopyPix = async () => {
    if (!order.pixCopyPaste) return;
    try {
      await navigator.clipboard.writeText(order.pixCopyPaste);
      toast.success('Código Pix copia-e-cola copiado!');
    } catch {
      toast.error('Não foi possível copiar automaticamente.');
    }
  };

  const handleSimulate = async (status: 'approved' | 'rejected') => {
    setIsSimulating(true);
    try {
      const res = await simulatePaymentWebhook({ orderId: order.id, status });
      const refreshed = await fetchOrderPaymentView(order.id);
      setOrder(refreshed);

      if (status === 'approved') {
        toast.success(
          `Pagamento aprovado! ${res.dxfGeneratedCount} arquivo(s) .DXF R12 gerado(s) no servidor para a oficina.`,
        );
      } else {
        toast.info('Pagamento marcado como recusado/cancelado.');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao simular webhook.');
    } finally {
      setIsSimulating(false);
    }
  };

  const isPaid = ['paid', 'cutting', 'shipped'].includes(order.status);
  const isCanceled = order.status === 'canceled';

  return (
    <Card className="mx-auto max-w-2xl">
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-extrabold text-ink">Pedido #{order.id}</h1>
          <p className="text-xs text-muted">
            {order.itemsCount} item(ns) • {order.shippingService ?? 'Frete desmontado'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {order.paymentProvider === 'simulator' ? (
            <Badge variant="kraft">
              <FlaskConical className="size-3" />
              Modo Sandbox / Simulador
            </Badge>
          ) : null}
          <Badge variant={isPaid ? 'ok' : isCanceled ? 'err' : 'warn'}>
            {isPaid ? 'Pago & Na Fila de Corte' : isCanceled ? 'Cancelado' : 'Aguardando Pagamento'}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="rounded-2xl border border-border bg-bg p-4 text-sm">
          <div className="flex justify-between text-xs text-muted">
            <span>Subtotal</span>
            <span>R$ {order.subtotalBrl.toFixed(2).replace('.', ',')}</span>
          </div>
          {order.discountBrl > 0 ? (
            <div className="mt-1 flex justify-between text-xs font-bold text-cta">
              <span>Desconto Pix</span>
              <span>− R$ {order.discountBrl.toFixed(2).replace('.', ',')}</span>
            </div>
          ) : null}
          <div className="mt-1 flex justify-between text-xs text-muted">
            <span>Frete</span>
            <span>R$ {order.shippingCostBrl.toFixed(2).replace('.', ',')}</span>
          </div>
          <div className="mt-2 flex justify-between border-t border-border pt-2 text-lg font-extrabold text-ink">
            <span>Total</span>
            <span>R$ {order.totalBrl.toFixed(2).replace('.', ',')}</span>
          </div>
        </div>

        {isPaid ? (
          <div className="space-y-3 rounded-2xl border border-status-ok-bg bg-status-ok-bg/60 p-4 text-status-ok-fg">
            <div className="flex items-center gap-2 font-extrabold">
              <CheckCircle2 className="size-5 shrink-0" />
              <span>Pagamento confirmado!</span>
            </div>
            <p className="text-xs">
              Seu pedido entrou automaticamente na fila de corte a laser da oficina com os moldes
              vetoriais gerados no servidor.
            </p>
            <Link
              href="/meus-pedidos"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-ink px-4 text-xs font-bold text-white"
            >
              <Package className="size-4" />
              Acompanhar em Meus Pedidos
            </Link>
          </div>
        ) : isCanceled ? (
          <div className="space-y-2 rounded-2xl border border-status-err-bg bg-status-err-bg/60 p-4 text-status-err-fg">
            <div className="flex items-center gap-2 font-extrabold">
              <XCircle className="size-5 shrink-0" />
              <span>Pedido cancelado</span>
            </div>
            <p className="text-xs">
              Você pode montar um novo pedido no Estúdio 3D a qualquer momento.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {order.paymentMethod === 'pix' && order.pixCopyPaste ? (
              <div className="space-y-2.5 rounded-2xl border border-border bg-surface p-4">
                <div className="flex items-center gap-2 text-sm font-extrabold text-ink">
                  <QrCode className="size-4 text-cta" />
                  <span>Pix Copia e Cola</span>
                </div>
                <pre className="overflow-x-auto rounded-xl bg-bg p-3 text-[11px] font-mono text-muted">
                  {order.pixCopyPaste}
                </pre>
                <Button type="button" variant="outline" size="sm" onClick={handleCopyPix}>
                  <Copy className="size-4" />
                  Copiar Código Pix
                </Button>
              </div>
            ) : order.checkoutUrl ? (
              <a
                href={order.checkoutUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-cta px-5 text-sm font-bold text-white"
              >
                <ExternalLink className="size-4" />
                Abrir Checkout do Cartão
              </a>
            ) : (
              <p className="rounded-xl bg-bg p-3 text-xs text-muted">
                Cobrança de cartão registrada no simulador local aguardando confirmação.
              </p>
            )}

            {isSimulatorAllowed && order.paymentProvider === 'simulator' ? (
              <div className="space-y-2.5 rounded-2xl border border-dashed border-kraft bg-kraft-soft/50 p-4">
                <div className="text-xs font-extrabold text-kraft-deep">
                  Simulador Sandbox Local (dispara webhook HMAC real `/api/webhooks/payments`)
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="primary"
                    isLoading={isSimulating}
                    onClick={() => void handleSimulate('approved')}
                  >
                    <CheckCircle2 className="size-4" />
                    Simular Pagamento Aprovado
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    isLoading={isSimulating}
                    onClick={() => void handleSimulate('rejected')}
                  >
                    <XCircle className="size-4" />
                    Simular Recusa
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
OrderPaymentClient.displayName = 'OrderPaymentClient';
