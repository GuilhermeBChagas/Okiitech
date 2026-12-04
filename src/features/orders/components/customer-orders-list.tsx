import { Box, ChevronLeft, ChevronRight, Package, Truck } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { getBoxModelBySlug } from '@/config/app';
import type { BoxModelSlug } from '@/lib/cad/types';
import { type CustomerOrderSummary, ORDER_STATUS_META } from '../types';

export interface CustomerOrdersListProps {
  orders: CustomerOrderSummary[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export function CustomerOrdersList({
  orders,
  totalCount,
  page,
  pageSize,
}: CustomerOrdersListProps) {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  if (orders.length === 0) {
    return (
      <EmptyState
        icon={<Package className="size-7" />}
        title="Você ainda não tem pedidos"
        description="Personalize sua primeira embalagem no Estúdio 3D com medidas livres em centímetros e gravação a laser."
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
    <div className="space-y-4">
      {orders.map((order) => {
        const meta = ORDER_STATUS_META[order.status];
        const formattedDate = new Date(order.createdAt).toLocaleDateString('pt-BR', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        });

        return (
          <Card key={order.id}>
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-extrabold text-ink">Pedido #{order.id}</span>
                <Badge variant={meta.badgeVariant}>{meta.label}</Badge>
              </div>
              <span className="text-xs font-semibold text-muted">{formattedDate}</span>
            </CardHeader>

            <CardContent className="space-y-3">
              <div className="space-y-2">
                {order.items.map((item) => {
                  const modelDef = getBoxModelBySlug(item.modelSlug as BoxModelSlug);
                  return (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-bg px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Box className="size-4 shrink-0 text-kraft" />
                        <div className="min-w-0">
                          <div className="truncate font-bold text-ink">
                            {item.qty}× {modelDef.name}
                          </div>
                          <div className="text-muted">
                            {item.widthCm} × {item.depthCm} × {item.heightCm} cm • Material:{' '}
                            {item.materialCode}
                          </div>
                        </div>
                      </div>
                      <div className="font-bold text-ink">
                        R$ {(item.unitPriceBrl * item.qty).toFixed(2).replace('.', ',')}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3 text-xs">
                <div className="flex items-center gap-2 text-muted">
                  <Truck className="size-4 text-kraft" />
                  {order.trackingCode ? (
                    <span>
                      Rastreio: <strong className="text-ink">{order.trackingCode}</strong>
                    </span>
                  ) : (
                    <span>
                      {order.shippingService ?? 'Envio desmontado'} • Código de rastreio após corte
                    </span>
                  )}
                </div>
                <div className="text-sm font-extrabold text-ink">
                  Total: R$ {order.totalBrl.toFixed(2).replace('.', ',')}
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}

      {totalPages > 1 ? (
        <div className="flex items-center justify-between pt-2">
          <Link
            href={`/meus-pedidos?page=${Math.max(1, page - 1)}`}
            aria-disabled={page <= 1}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-surface px-4 text-xs font-bold ${
              page <= 1 ? 'pointer-events-none opacity-45' : 'hover:border-ink'
            }`}
          >
            <ChevronLeft className="size-4" />
            Anterior
          </Link>
          <span className="text-xs font-semibold text-muted">
            Página {page} de {totalPages}
          </span>
          <Link
            href={`/meus-pedidos?page=${Math.min(totalPages, page + 1)}`}
            aria-disabled={page >= totalPages}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-surface px-4 text-xs font-bold ${
              page >= totalPages ? 'pointer-events-none opacity-45' : 'hover:border-ink'
            }`}
          >
            Próxima
            <ChevronRight className="size-4" />
          </Link>
        </div>
      ) : null}
    </div>
  );
}
CustomerOrdersList.displayName = 'CustomerOrdersList';
