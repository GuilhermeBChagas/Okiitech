'use client';

import { Download, FileArchive, Layers, RefreshCw, Save, Scissors } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { getBoxModelBySlug } from '@/config/app';
import type { NestSheetConfig } from '@/lib/cad/nesting';
import type { BoxModelSlug } from '@/lib/cad/types';
import {
  createCutBatchRequest,
  fetchAdminOrders,
  fetchCutBatchDetail,
  fetchCutBatches,
  getCutBatchZipUrl,
  previewCutBatch,
  requestCutBatchSheetSignedUrl,
  updateCutBatchRequest,
} from '../services/admin-api';
import type {
  AdminOrderRecord,
  CutBatchDetail,
  CutBatchPreviewDto,
  CutBatchRecord,
  CutBatchStatus,
} from '../types';
import { SheetNestingPreview } from './sheet-nesting-preview';

export interface CutBatchPlannerPanelProps {
  canManage: boolean;
  canDownloadDxf: boolean;
  canMoveOrders: boolean;
  defaultSheets: { fold: NestSheetConfig; finger_joint: NestSheetConfig };
  initialItemIds: string[];
}

interface ItemInfo {
  materialCode: string;
  modelSlug: string;
  orderId: number;
  label: string;
  qty: number;
}

interface SheetForm {
  widthMm: string;
  heightMm: string;
  marginMm: string;
  gapMm: string;
}

const BATCH_STATUS_META: Record<
  CutBatchStatus,
  { label: string; variant: 'ok' | 'warn' | 'err' | 'kraft' | 'neutral' }
> = {
  draft: { label: 'Rascunho', variant: 'kraft' },
  in_cutting: { label: 'Em Corte', variant: 'warn' },
  done: { label: 'Concluído', variant: 'ok' },
  canceled: { label: 'Cancelado', variant: 'err' },
};

function toForm(sheet: NestSheetConfig): SheetForm {
  return {
    widthMm: String(sheet.widthMm),
    heightMm: String(sheet.heightMm),
    marginMm: String(sheet.marginMm),
    gapMm: String(sheet.gapMm),
  };
}

function triggerDownload(url: string, fileName: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function CutBatchPlannerPanel({
  canManage,
  canDownloadDxf,
  canMoveOrders,
  defaultSheets,
  initialItemIds,
}: CutBatchPlannerPanelProps) {
  const [tab, setTab] = useState<'new' | 'history'>('new');

  // Pedidos disponíveis
  const [orders, setOrders] = useState<AdminOrderRecord[]>([]);
  const [orderPage, setOrderPage] = useState(1);
  const [orderTotal, setOrderTotal] = useState(0);
  const [orderPageSize, setOrderPageSize] = useState(15);
  const [isLoadingOrders, setIsLoadingOrders] = useState(true);
  const [itemInfo, setItemInfo] = useState<Record<string, ItemInfo>>({});

  // Seleção e configuração
  const [selectedIds, setSelectedIds] = useState<string[]>(initialItemIds);
  const [mdfMode, setMdfMode] = useState<'by_part' | 'by_box'>('by_part');
  const [sheetForm, setSheetForm] = useState<SheetForm>(toForm(defaultSheets.fold));
  const [isSheetTouched, setIsSheetTouched] = useState(false);
  const [moveToCutting, setMoveToCutting] = useState(false);
  const [preview, setPreview] = useState<CutBatchPreviewDto | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Histórico
  const [batches, setBatches] = useState<CutBatchRecord[]>([]);
  const [batchPage, setBatchPage] = useState(1);
  const [batchTotal, setBatchTotal] = useState(0);
  const [batchPageSize, setBatchPageSize] = useState(10);
  const [isLoadingBatches, setIsLoadingBatches] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [expandedDetail, setExpandedDetail] = useState<CutBatchDetail | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const didAutoPreview = useRef(false);

  const firstSelected = selectedIds[0] ? itemInfo[selectedIds[0]] : undefined;
  const lockedMaterial = firstSelected?.materialCode ?? null;
  const kind: 'fold' | 'finger_joint' =
    firstSelected?.modelSlug === 'rigida-mdf' ? 'finger_joint' : (preview?.cadType ?? 'fold');
  const isMdf = kind === 'finger_joint';

  const loadOrders = useCallback(async () => {
    setIsLoadingOrders(true);
    try {
      const res = await fetchAdminOrders({ page: orderPage, status: 'paid' });
      setOrders(res.orders);
      setOrderTotal(res.totalCount);
      setOrderPageSize(res.pageSize);
      setItemInfo((prev) => {
        const next = { ...prev };
        for (const order of res.orders) {
          for (const item of order.items) {
            next[item.id] = {
              materialCode: item.materialCode,
              modelSlug: item.modelSlug,
              orderId: order.id,
              qty: item.qty,
              label: `#${order.id} ${getBoxModelBySlug(item.modelSlug as BoxModelSlug).name} ${item.widthMm}×${item.depthMm}×${item.heightMm}`,
            };
          }
        }
        return next;
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Falha ao carregar pedidos.');
    } finally {
      setIsLoadingOrders(false);
    }
  }, [orderPage]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const loadBatches = useCallback(async () => {
    setIsLoadingBatches(true);
    try {
      const res = await fetchCutBatches(batchPage);
      setBatches(res.batches);
      setBatchTotal(res.totalCount);
      setBatchPageSize(res.pageSize);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Falha ao carregar lotes.');
    } finally {
      setIsLoadingBatches(false);
    }
  }, [batchPage]);

  useEffect(() => {
    if (tab === 'history') void loadBatches();
  }, [tab, loadBatches]);

  // Ajusta o padrão da chapa ao tipo de material enquanto o usuário não editou manualmente.
  useEffect(() => {
    if (!isSheetTouched) setSheetForm(toForm(defaultSheets[kind]));
  }, [kind, isSheetTouched, defaultSheets]);

  const buildPayload = useCallback(() => {
    const num = (v: string) => (v.trim() === '' ? undefined : Number(v.replace(',', '.')));
    const sheet = isSheetTouched
      ? {
          widthMm: num(sheetForm.widthMm),
          heightMm: num(sheetForm.heightMm),
          marginMm: num(sheetForm.marginMm),
          gapMm: num(sheetForm.gapMm),
        }
      : undefined;
    return { orderItemIds: selectedIds, mdfMode, sheet };
  }, [isSheetTouched, sheetForm, selectedIds, mdfMode]);

  const handleCalculate = useCallback(async () => {
    if (selectedIds.length === 0) {
      toast.warning('Selecione ao menos um item de pedido.');
      return;
    }
    setIsCalculating(true);
    try {
      const { preview: result } = await previewCutBatch(buildPayload());
      setPreview(result);
      if (!isSheetTouched) setSheetForm(toForm(result.sheet));
      if (result.unplaced.length > 0) {
        toast.warning(`${result.unplaced.length} peça(s) não couberam na chapa.`);
      }
    } catch (err) {
      setPreview(null);
      toast.error(err instanceof Error ? err.message : 'Erro ao calcular encaixe.');
    } finally {
      setIsCalculating(false);
    }
  }, [selectedIds, buildPayload, isSheetTouched]);

  useEffect(() => {
    if (didAutoPreview.current || initialItemIds.length === 0) return;
    didAutoPreview.current = true;
    void handleCalculate();
  }, [initialItemIds, handleCalculate]);

  const toggleItem = (itemId: string) => {
    setPreview(null);
    setSelectedIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId],
    );
  };

  const touchSheet = (key: keyof SheetForm, value: string) => {
    setIsSheetTouched(true);
    setPreview(null);
    setSheetForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    if (!preview || preview.unplaced.length > 0) return;
    setIsSaving(true);
    try {
      await createCutBatchRequest({ ...buildPayload(), moveOrdersToCutting: moveToCutting });
      toast.success('Lote de corte criado e .DXF unificados gerados!');
      setSelectedIds([]);
      setPreview(null);
      setMoveToCutting(false);
      setIsSheetTouched(false);
      setTab('history');
      setBatchPage(1);
      await Promise.all([loadBatches(), loadOrders()]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao salvar lote.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSheetDownload = async (batchId: string, sheetIndex: number) => {
    setBusyKey(`${batchId}:${sheetIndex}`);
    try {
      const { signedUrl, fileName, expiresInSeconds } = await requestCutBatchSheetSignedUrl(
        batchId,
        sheetIndex,
      );
      triggerDownload(signedUrl, fileName);
      toast.success(`DXF liberado (${fileName}) • URL válida por ${expiresInSeconds}s.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Falha ao baixar .DXF.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleAction = async (batchId: string, action: 'mark_cutting' | 'mark_done' | 'cancel') => {
    setBusyKey(`${batchId}:${action}`);
    try {
      await updateCutBatchRequest(batchId, action);
      toast.success('Lote atualizado!');
      await Promise.all([loadBatches(), loadOrders()]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao atualizar lote.');
    } finally {
      setBusyKey(null);
    }
  };

  const toggleExpand = async (batchId: string) => {
    if (expandedId === batchId) {
      setExpandedId(null);
      setExpandedDetail(null);
      return;
    }
    setExpandedId(batchId);
    setExpandedDetail(null);
    try {
      const { batch } = await fetchCutBatchDetail(batchId);
      setExpandedDetail(batch);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao carregar lote.');
    }
  };

  const orderTotalPages = Math.max(1, Math.ceil(orderTotal / orderPageSize));
  const batchTotalPages = Math.max(1, Math.ceil(batchTotal / batchPageSize));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink">Planos de Corte</h1>
          <p className="mt-1 text-sm text-muted">
            Encaixe automático de pedidos do mesmo material em chapas, com .DXF unificado (mm).
          </p>
        </div>
        <div
          role="tablist"
          aria-label="Seções de planos de corte"
          className="inline-flex rounded-xl border border-border bg-surface p-1"
        >
          {(['new', 'history'] as const).map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={`min-h-11 rounded-lg px-4 text-xs font-bold cursor-pointer ${
                tab === key ? 'bg-ink text-white' : 'text-muted hover:text-ink'
              }`}
            >
              {key === 'new' ? 'Novo Plano de Corte' : 'Histórico de Lotes'}
            </button>
          ))}
        </div>
      </div>

      {tab === 'new' ? (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-ink">Pedidos pagos na fila</h2>
              <span className="text-xs font-semibold text-muted">
                {selectedIds.length} item(ns) selecionado(s)
              </span>
            </CardHeader>
            <CardContent className="space-y-2">
              {isLoadingOrders ? (
                <div className="h-24 animate-pulse rounded-xl bg-surface-muted" />
              ) : orders.length === 0 ? (
                <EmptyState
                  title="Nenhum pedido pago na fila"
                  description="Pedidos pagos aparecem aqui para montar o plano de corte."
                />
              ) : (
                orders.map((order) => (
                  <div key={order.id} className="rounded-xl border border-border p-2.5">
                    <div className="mb-1 text-xs font-extrabold text-ink">Pedido #{order.id}</div>
                    <div className="space-y-1">
                      {order.items.map((item) => {
                        const isChecked = selectedIds.includes(item.id);
                        const isBlocked =
                          !isChecked &&
                          lockedMaterial !== null &&
                          item.materialCode !== lockedMaterial;
                        return (
                          <label
                            key={item.id}
                            className={`flex min-h-11 items-center gap-2.5 rounded-lg px-2 text-xs ${
                              isBlocked ? 'opacity-45' : 'cursor-pointer hover:bg-kraft-soft'
                            }`}
                          >
                            <input
                              type="checkbox"
                              className="size-4 shrink-0 accent-ink"
                              checked={isChecked}
                              disabled={isBlocked}
                              onChange={() => toggleItem(item.id)}
                            />
                            <span className="min-w-0 flex-1 break-words font-semibold text-ink">
                              {item.qty}× {getBoxModelBySlug(item.modelSlug as BoxModelSlug).name} •{' '}
                              {item.widthMm}×{item.depthMm}×{item.heightMm} mm
                            </span>
                            <Badge variant="neutral">{item.materialCode}</Badge>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}

              {orderTotalPages > 1 ? (
                <div className="flex items-center justify-between pt-1 text-xs">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={orderPage <= 1}
                    onClick={() => setOrderPage((p) => p - 1)}
                  >
                    Anterior
                  </Button>
                  <span className="font-semibold text-muted">
                    {orderPage}/{orderTotalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={orderPage >= orderTotalPages}
                    onClick={() => setOrderPage((p) => p + 1)}
                  >
                    Próxima
                  </Button>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <div className="space-y-5">
            <Card>
              <CardHeader>
                <h2 className="text-sm font-extrabold text-ink">Chapa e distribuição</h2>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-4">
                  <Input
                    label="Largura (mm)"
                    type="number"
                    value={sheetForm.widthMm}
                    onChange={(e) => touchSheet('widthMm', e.target.value)}
                  />
                  <Input
                    label="Altura (mm)"
                    type="number"
                    value={sheetForm.heightMm}
                    onChange={(e) => touchSheet('heightMm', e.target.value)}
                  />
                  <Input
                    label="Margem (mm)"
                    type="number"
                    value={sheetForm.marginMm}
                    onChange={(e) => touchSheet('marginMm', e.target.value)}
                  />
                  <Input
                    label="Espaço entre peças (mm)"
                    type="number"
                    value={sheetForm.gapMm}
                    onChange={(e) => touchSheet('gapMm', e.target.value)}
                  />
                </div>
                <p className="text-[11px] text-muted">
                  Padrão vindo de Configurações; edite para aproveitar retalhos.
                </p>

                {isMdf ? (
                  <fieldset className="flex flex-wrap gap-2 border-0 p-0">
                    <legend className="sr-only">Modo MDF</legend>
                    {(
                      [
                        ['by_part', 'Por peça (máx. aproveitamento)'],
                        ['by_box', 'Caixa completa (peças juntas)'],
                      ] as const
                    ).map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={mdfMode === value}
                        onClick={() => {
                          setPreview(null);
                          setMdfMode(value);
                        }}
                        className={`min-h-11 rounded-xl border px-3 text-xs font-bold cursor-pointer ${
                          mdfMode === value
                            ? 'border-ink bg-ink text-white'
                            : 'border-border bg-surface text-ink hover:border-ink'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </fieldset>
                ) : null}

                <Button
                  variant="dark"
                  isLoading={isCalculating}
                  disabled={selectedIds.length === 0}
                  onClick={() => void handleCalculate()}
                >
                  <Layers className="size-4" />
                  Calcular encaixe
                </Button>
              </CardContent>
            </Card>

            {preview ? (
              <Card>
                <CardHeader className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-extrabold text-ink">
                    {preview.materialName} • {preview.sheets.length} chapa(s)
                  </h2>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="ok">
                      Aproveitamento {preview.totalUtilizationPct.toFixed(1)}%
                    </Badge>
                    <Badge variant="neutral">{preview.totalParts} peça(s)</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {preview.unplaced.length > 0 ? (
                    <div className="rounded-xl border border-status-err-fg/30 bg-status-err-bg p-3 text-xs font-semibold text-status-err-fg">
                      {preview.unplaced.slice(0, 3).map((u) => (
                        <div key={u.label + u.reason}>
                          {u.label}: {u.reason}
                        </div>
                      ))}
                      {preview.unplaced.length > 3 ? (
                        <div>+ {preview.unplaced.length - 3} outra(s) peça(s).</div>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="grid gap-4 md:grid-cols-2">
                    {preview.sheets.map((sheet) => (
                      <SheetNestingPreview
                        key={sheet.index}
                        sheet={sheet}
                        sheetWidthMm={preview.sheet.widthMm}
                        sheetHeightMm={preview.sheet.heightMm}
                        marginMm={preview.sheet.marginMm}
                      />
                    ))}
                  </div>

                  {canManage ? (
                    <div className="flex flex-wrap items-center gap-3 border-t border-border pt-3">
                      {canMoveOrders ? (
                        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-xs font-semibold text-ink">
                          <input
                            type="checkbox"
                            className="size-4 accent-ink"
                            checked={moveToCutting}
                            onChange={(e) => setMoveToCutting(e.target.checked)}
                          />
                          Marcar pedidos como Em Corte
                        </label>
                      ) : null}
                      <Button
                        variant="primary"
                        isLoading={isSaving}
                        disabled={preview.unplaced.length > 0}
                        onClick={() => void handleSave()}
                      >
                        <Save className="size-4" />
                        Salvar lote e gerar .DXF
                      </Button>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex justify-end">
            <Button variant="outline" size="sm" onClick={() => void loadBatches()}>
              <RefreshCw className="size-4" />
              Atualizar
            </Button>
          </div>

          {isLoadingBatches ? (
            <div className="h-24 animate-pulse rounded-2xl border border-border bg-surface" />
          ) : batches.length === 0 ? (
            <EmptyState
              title="Nenhum lote de corte"
              description="Crie um plano de corte para ele aparecer no histórico."
            />
          ) : (
            batches.map((batch) => {
              const meta = BATCH_STATUS_META[batch.status];
              const isOpen = expandedId === batch.id;
              const isFinished = batch.status === 'done' || batch.status === 'canceled';
              return (
                <Card key={batch.id}>
                  <CardContent className="space-y-3 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-base font-extrabold text-ink">
                            Lote {batch.id.slice(0, 8)}
                          </span>
                          <Badge variant={meta.variant}>{meta.label}</Badge>
                          <Badge variant="neutral">{batch.materialCode}</Badge>
                        </div>
                        <div className="text-xs text-muted">
                          {batch.sheetsCount} chapa(s) {batch.sheetWidthMm}×{batch.sheetHeightMm} mm
                          • {batch.totalParts} peça(s) • aproveitamento{' '}
                          {batch.utilizationPct.toFixed(1)}% •{' '}
                          {new Date(batch.createdAt).toLocaleString('pt-BR')}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {canDownloadDxf ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              triggerDownload(getCutBatchZipUrl(batch.id), `lote_${batch.id}.zip`)
                            }
                          >
                            <FileArchive className="size-4" />
                            Baixar .ZIP
                          </Button>
                        ) : null}
                        <Button
                          variant="dark"
                          size="sm"
                          onClick={() => void toggleExpand(batch.id)}
                        >
                          <Scissors className="size-4" />
                          {isOpen ? 'Ocultar chapas' : 'Ver chapas'}
                        </Button>
                      </div>
                    </div>

                    {canManage && !isFinished ? (
                      <div className="flex flex-wrap gap-2">
                        {canMoveOrders && batch.status === 'draft' ? (
                          <Button
                            variant="outline"
                            size="sm"
                            isLoading={busyKey === `${batch.id}:mark_cutting`}
                            onClick={() => void handleAction(batch.id, 'mark_cutting')}
                          >
                            Iniciar corte (pedidos → Em Corte)
                          </Button>
                        ) : null}
                        <Button
                          variant="outline"
                          size="sm"
                          isLoading={busyKey === `${batch.id}:mark_done`}
                          onClick={() => void handleAction(batch.id, 'mark_done')}
                        >
                          Concluir
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          isLoading={busyKey === `${batch.id}:cancel`}
                          onClick={() => void handleAction(batch.id, 'cancel')}
                        >
                          Cancelar lote
                        </Button>
                      </div>
                    ) : null}

                    {isOpen ? (
                      expandedDetail ? (
                        <div className="grid gap-4 border-t border-border pt-3 md:grid-cols-2">
                          {expandedDetail.sheets.map((sheet) => (
                            <div key={sheet.index} className="space-y-2">
                              <SheetNestingPreview
                                sheet={{
                                  index: sheet.index,
                                  placements: sheet.placements,
                                  usedAreaMm2: 0,
                                  utilizationPct: sheet.utilizationPct,
                                }}
                                sheetWidthMm={expandedDetail.sheetWidthMm}
                                sheetHeightMm={expandedDetail.sheetHeightMm}
                                marginMm={expandedDetail.marginMm}
                              />
                              {canDownloadDxf && sheet.hasDxf ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  isLoading={busyKey === `${batch.id}:${sheet.index}`}
                                  onClick={() => void handleSheetDownload(batch.id, sheet.index)}
                                >
                                  <Download className="size-4" />
                                  Baixar .DXF da chapa {sheet.index}
                                </Button>
                              ) : null}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="h-24 animate-pulse rounded-xl bg-surface-muted" />
                      )
                    ) : null}
                  </CardContent>
                </Card>
              );
            })
          )}

          {batchTotalPages > 1 ? (
            <div className="flex items-center justify-between text-xs">
              <Button
                variant="outline"
                size="sm"
                disabled={batchPage <= 1}
                onClick={() => setBatchPage((p) => p - 1)}
              >
                Anterior
              </Button>
              <span className="font-semibold text-muted">
                {batchPage}/{batchTotalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={batchPage >= batchTotalPages}
                onClick={() => setBatchPage((p) => p + 1)}
              >
                Próxima
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
CutBatchPlannerPanel.displayName = 'CutBatchPlannerPanel';
