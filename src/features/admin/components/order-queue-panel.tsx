'use client';

import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  LayoutGrid,
  Plus,
  RefreshCw,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { DetailModal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import { getBoxModelBySlug } from '@/config/app';
import { ORDER_STATUS_META } from '@/features/orders/types';
import type { BoxModelSlug } from '@/lib/cad/types';
import {
  createAdminTestOrder,
  fetchAdminOrders,
  requestOrderItemDxfSignedUrl,
  updateAdminOrderStatus,
} from '../services/admin-api';
import type { AdminOrderRecord } from '../types';

export interface OrderQueuePanelProps {
  canUpdateStatus: boolean;
  canDownloadDxf: boolean;
  canPlanCuts: boolean;
  isDevMode: boolean;
}

const ORDER_STATUS_CARD_STYLES: Record<AdminOrderRecord['status'], string> = {
  pending: 'border-l-status-warn-fg bg-status-warn-bg/20',
  paid: 'border-l-brand bg-brand-soft/30',
  cutting: 'border-l-cad-crease bg-cad-crease/5',
  shipped: 'border-l-status-ok-fg bg-status-ok-bg/20',
  canceled: 'border-l-status-err-fg bg-status-err-bg/20',
};

const STATUS_FILTER_OPTIONS = [
  { value: 'all', label: 'Todos os status' },
  { value: 'paid', label: 'Pago (Fila de Corte)' },
  { value: 'cutting', label: 'Em Corte' },
  { value: 'shipped', label: 'Enviado' },
  { value: 'pending', label: 'Aguardando Pagamento' },
  { value: 'canceled', label: 'Cancelado' },
];

export function OrderQueuePanel({
  canUpdateStatus,
  canDownloadDxf,
  canPlanCuts,
  isDevMode,
}: OrderQueuePanelProps) {
  const [orders, setOrders] = useState<AdminOrderRecord[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [statusFilter, setStatusFilter] = useState('all');
  const [isLoading, setIsLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<AdminOrderRecord | null>(null);
  const [editStatus, setEditStatus] = useState('paid');
  const [editTracking, setEditTracking] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [downloadingItemId, setDownloadingItemId] = useState<string | null>(null);
  const [isCreatingTest, setIsCreatingTest] = useState(false);
  const [cutSelection, setCutSelection] = useState<
    Record<number, { materialCode: string; itemIds: string[] }>
  >({});

  const selectedOrderEntries = Object.values(cutSelection);
  const lockedMaterial = selectedOrderEntries[0]?.materialCode ?? null;
  const selectedItemIds = selectedOrderEntries.flatMap((entry) => entry.itemIds);

  const toggleCutSelection = (order: AdminOrderRecord) => {
    if (cutSelection[order.id]) {
      setCutSelection((prev) => {
        const next = { ...prev };
        delete next[order.id];
        return next;
      });
      return;
    }
    const materials = new Set(order.items.map((item) => item.materialCode));
    if (materials.size !== 1) {
      toast.warning('O pedido possui mais de um material; selecione-o no planejador de corte.');
      return;
    }
    const materialCode = order.items[0]!.materialCode;
    if (lockedMaterial && lockedMaterial !== materialCode) {
      toast.warning('Selecione pedidos de um único material por lote de corte.');
      return;
    }
    setCutSelection((prev) => ({
      ...prev,
      [order.id]: { materialCode, itemIds: order.items.map((item) => item.id) },
    }));
  };

  const loadOrders = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetchAdminOrders({ page, status: statusFilter });
      setOrders(res.orders);
      setTotalCount(res.totalCount);
      setPageSize(res.pageSize);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Falha ao carregar pedidos.');
    } finally {
      setIsLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const openOrderModal = (order: AdminOrderRecord) => {
    setSelectedOrder(order);
    setEditStatus(order.status);
    setEditTracking(order.trackingCode ?? '');
  };

  const handleSaveOrder = async () => {
    if (!selectedOrder) return;
    setIsSaving(true);
    try {
      await updateAdminOrderStatus(selectedOrder.id, {
        status: editStatus,
        trackingCode: editTracking.trim() || null,
      });
      toast.success(`Pedido #${selectedOrder.id} atualizado!`);
      setSelectedOrder(null);
      await loadOrders();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao atualizar pedido.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadDxf = async (itemId: string) => {
    setDownloadingItemId(itemId);
    try {
      const { signedUrl, fileName, expiresInSeconds } = await requestOrderItemDxfSignedUrl(itemId);
      const a = document.createElement('a');
      a.href = signedUrl;
      a.download = fileName;
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      a.remove();
      toast.success(`DXF liberado (${fileName}) • URL assinada válida por ${expiresInSeconds}s.`);
      await loadOrders();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Falha ao baixar .DXF.');
    } finally {
      setDownloadingItemId(null);
    }
  };

  const handleCreateTestOrder = async () => {
    setIsCreatingTest(true);
    try {
      const { orderId } = await createAdminTestOrder();
      toast.success(`Pedido de teste #${orderId} criado na fila!`);
      await loadOrders();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao criar pedido de teste.');
    } finally {
      setIsCreatingTest(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink">
            Fila de Corte & Produção
          </h1>
          <p className="mt-1 text-sm text-muted">
            Medidas exibidas em milímetros (mm) para operação direta no SmartCarve.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isDevMode && canUpdateStatus ? (
            <Button
              variant="outline"
              size="sm"
              isLoading={isCreatingTest}
              onClick={handleCreateTestOrder}
            >
              <Plus className="size-4" />
              Gerar Pedido Teste
            </Button>
          ) : null}
          <Button variant="outline" size="sm" onClick={() => void loadOrders()}>
            <RefreshCw className="size-4" />
            Atualizar
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-end justify-between gap-3 py-4">
          <div className="w-full sm:w-64">
            <Select
              label="Filtrar por status"
              value={statusFilter}
              onChange={(e) => {
                setPage(1);
                setStatusFilter(e.target.value);
              }}
              options={STATUS_FILTER_OPTIONS}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-muted">
            <span>{totalCount} pedido(s) encontrado(s)</span>
            {canPlanCuts && selectedItemIds.length > 0 ? (
              <Link
                href={`/admin/planos-corte?itens=${selectedItemIds.slice(0, 100).join(',')}`}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-ink px-4 text-xs font-bold text-white hover:bg-ink-hover"
              >
                <LayoutGrid className="size-4" />
                Otimizar Chapas ({selectedOrderEntries.length})
              </Link>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="space-y-3">
          <div className="h-24 animate-pulse rounded-2xl border border-border bg-surface" />
          <div className="h-24 animate-pulse rounded-2xl border border-border bg-surface" />
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          title="Nenhum pedido encontrado"
          description="Não há pedidos para o filtro selecionado no momento."
        />
      ) : (
        <div className="space-y-3">
          {orders.map((order) => {
            const meta = ORDER_STATUS_META[order.status];
            const firstItem = order.items[0];
            return (
              <Card
                key={order.id}
                className={`border-l-4 ${ORDER_STATUS_CARD_STYLES[order.status]}`}
              >
                <CardContent className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-4 gap-y-3 py-4 sm:grid-cols-[1.25rem_minmax(0,1fr)_auto] sm:items-center">
                  {canPlanCuts && order.status === 'paid' ? (
                    <input
                      type="checkbox"
                      aria-label={`Selecionar pedido #${order.id} para otimizar chapas`}
                      className="size-5 shrink-0 cursor-pointer accent-ink"
                      checked={Boolean(cutSelection[order.id])}
                      onChange={() => toggleCutSelection(order)}
                    />
                  ) : (
                    <span aria-hidden="true" className="size-5" />
                  )}
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-extrabold text-ink">Pedido #{order.id}</span>
                      <Badge variant={meta.badgeVariant}>{meta.label}</Badge>
                      {firstItem?.dxfStoragePath ? (
                        <Badge variant="ok">DXF Pronto</Badge>
                      ) : firstItem?.dxfError ? (
                        <Badge variant="err">Erro DXF</Badge>
                      ) : null}
                      {order.trackingCode ? (
                        <Badge variant="neutral">Rastreio: {order.trackingCode}</Badge>
                      ) : null}
                    </div>
                    <div className="text-xs text-muted">
                      {order.customerName} ({order.customerEmail}) •{' '}
                      {new Date(order.createdAt).toLocaleString('pt-BR')}
                    </div>
                    {firstItem ? (
                      <div className="text-xs font-semibold text-ink">
                        {firstItem.qty}×{' '}
                        {getBoxModelBySlug(firstItem.modelSlug as BoxModelSlug).name} •{' '}
                        {firstItem.widthMm}×{firstItem.depthMm}×{firstItem.heightMm} mm (
                        {firstItem.materialCode})
                        {order.items.length > 1 ? ` + ${order.items.length - 1} item(ns)` : ''}
                      </div>
                    ) : null}
                  </div>

                  <div className="col-start-2 flex flex-wrap items-center gap-2 sm:col-start-auto">
                    {canDownloadDxf && firstItem ? (
                      <Button
                        variant="outline"
                        size="sm"
                        isLoading={downloadingItemId === firstItem.id}
                        onClick={() => void handleDownloadDxf(firstItem.id)}
                      >
                        <Download className="size-4" />
                        Baixar .DXF
                      </Button>
                    ) : null}
                    <Button variant="dark" size="sm" onClick={() => openOrderModal(order)}>
                      <Eye className="size-4" />
                      Detalhes
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {totalPages > 1 ? (
        <div className="flex items-center justify-between pt-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft className="size-4" />
            Anterior
          </Button>
          <span className="text-xs font-semibold text-muted">
            Página {page} de {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            Próxima
            <ChevronRight className="size-4" />
          </Button>
        </div>
      ) : null}

      <DetailModal
        isOpen={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={selectedOrder ? `Pedido #${selectedOrder.id}` : ''}
        subtitle={
          selectedOrder
            ? `${selectedOrder.customerName} • ${selectedOrder.customerEmail}`
            : undefined
        }
        footer={
          canUpdateStatus ? (
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setSelectedOrder(null)}>
                Fechar
              </Button>
              <Button variant="primary" isLoading={isSaving} onClick={handleSaveOrder}>
                Salvar Alterações
              </Button>
            </div>
          ) : (
            <div className="flex justify-end">
              <Button variant="outline" onClick={() => setSelectedOrder(null)}>
                Fechar
              </Button>
            </div>
          )
        }
      >
        {selectedOrder ? (
          <div className="space-y-4">
            <div className="space-y-2.5">
              {selectedOrder.items.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-border bg-bg p-3.5 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-extrabold text-ink">
                      {item.qty}× {getBoxModelBySlug(item.modelSlug as BoxModelSlug).name}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {item.dxfStoragePath ? <Badge variant="ok">DXF Pronto</Badge> : null}
                      {item.dxfError ? <Badge variant="err">Erro DXF</Badge> : null}
                      <Badge variant="kraft">{item.materialCode}</Badge>
                    </div>
                  </div>
                  {item.dxfError ? (
                    <div className="rounded-lg bg-status-err-bg px-2.5 py-1.5 text-[11px] font-semibold text-status-err-fg">
                      Erro automático no DXF: {item.dxfError}
                    </div>
                  ) : null}
                  <div className="text-xs text-muted">
                    Dimensões CAD:{' '}
                    <strong className="text-ink">
                      {item.widthMm} × {item.depthMm} × {item.heightMm} mm
                    </strong>{' '}
                    • Tampa: {item.lidStyle}
                  </div>
                  <div className="text-xs text-muted">
                    Personalização: <span className="text-ink">{item.customizationSummary}</span>
                  </div>
                  {canDownloadDxf ? (
                    <div className="pt-1">
                      <Button
                        variant="outline"
                        size="sm"
                        isLoading={downloadingItemId === item.id}
                        onClick={() => void handleDownloadDxf(item.id)}
                      >
                        <Download className="size-4" />
                        Baixar .DXF R12 (URL assinada 60s)
                      </Button>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>

            {selectedOrder.shippingAddress ? (
              <div className="rounded-2xl border border-border bg-bg p-3.5 text-xs space-y-1">
                <div className="font-extrabold text-ink">Endereço de Entrega</div>
                <div className="text-muted">
                  {selectedOrder.shippingAddress.recipientName} • CEP{' '}
                  {selectedOrder.shippingAddress.zipCode}
                </div>
                <div className="text-muted">
                  {selectedOrder.shippingAddress.street}, {selectedOrder.shippingAddress.number}
                  {selectedOrder.shippingAddress.complement
                    ? ` (${selectedOrder.shippingAddress.complement})`
                    : ''}{' '}
                  — {selectedOrder.shippingAddress.neighborhood},{' '}
                  {selectedOrder.shippingAddress.city}/{selectedOrder.shippingAddress.state}
                </div>
              </div>
            ) : null}

            {canUpdateStatus ? (
              <div className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
                <Select
                  label="Status da Produção"
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                  options={[
                    { value: 'pending', label: 'Aguardando Pagamento' },
                    { value: 'paid', label: 'Pago (Na Fila)' },
                    { value: 'cutting', label: 'Em Corte a Laser' },
                    { value: 'shipped', label: 'Enviado' },
                    { value: 'canceled', label: 'Cancelado' },
                  ]}
                />
                <Input
                  label="Código de Rastreio"
                  placeholder="Ex: BR123456789BR"
                  value={editTracking}
                  onChange={(e) => setEditTracking(e.target.value)}
                />
              </div>
            ) : null}
          </div>
        ) : null}
      </DetailModal>
    </div>
  );
}
OrderQueuePanel.displayName = 'OrderQueuePanel';
