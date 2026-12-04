import type { z } from 'zod';
import { getBoxModelBySlug } from '@/config/app';
import type {
  CutBatchDetail,
  CutBatchPreviewDto,
  CutBatchRecord,
  CutBatchStatus,
  createCutBatchSchema,
  cutBatchPreviewSchema,
} from '@/features/admin/types';
import { generateBoxCadDesign } from '@/lib/cad';
import {
  buildSheetUnifiedDxf,
  extractNestableParts,
  type NestablePart,
  type NestPlacement,
  type NestSheetConfig,
  nestParts,
} from '@/lib/cad/nesting';
import type { BoxModelSlug, LidStyle, MaterialSpec, SheetConfig } from '@/lib/cad/types';
import { buildZip } from '@/lib/cad/zip-builder';
import { getMaterialByCodeAdmin, getShopConfigAdmin } from '@/lib/supabase/catalog-server';
import { createSupabaseServiceRoleClient } from '@/lib/supabase/server';
import type { Json } from '@/types/database.types';
import { parseOrderItemEngravings } from './order-dxf-service';

const DXF_BUCKET = 'dxf-files';
const SIGNED_URL_EXPIRY_SECONDS = 60;
const MAX_PARTS_PER_BATCH = 1500;
const BATCH_PAGE_SIZE = 10;
const ELIGIBLE_ORDER_STATUSES = ['paid', 'cutting'];

type PreviewInput = z.infer<typeof cutBatchPreviewSchema>;
type CreateInput = z.infer<typeof createCutBatchSchema>;

/**
 * Padrão de chapa por tipo de material (parâmetros da máquina em `/admin/configuracoes`).
 * Papel/Kraft usa a folha com sua margem de segurança; MDF usa a mesa máxima com margem de 5 mm.
 */
export function getDefaultNestSheet(
  cadType: MaterialSpec['cadType'],
  sheetConfig: SheetConfig,
): NestSheetConfig {
  if (cadType === 'fold') {
    return {
      widthMm: sheetConfig.paperSheetWidthMm,
      heightMm: sheetConfig.paperSheetHeightMm,
      marginMm: sheetConfig.paperMarginMm,
      gapMm: 4,
    };
  }
  return {
    widthMm: sheetConfig.mdfMaxWidthMm,
    heightMm: sheetConfig.mdfMaxHeightMm,
    marginMm: 5,
    gapMm: 4,
  };
}

interface NestingRun {
  preview: CutBatchPreviewDto;
  partsById: Map<string, NestablePart>;
  orderIds: number[];
  itemQty: { orderItemId: string; orderId: number; qty: number }[];
  materialCode: string;
}

/**
 * Carrega os itens, valida o lote (mesmo material, pedidos pagos/em corte), converte em peças
 * e executa o nesting 2D. Não grava nada no banco.
 */
async function runNesting(input: PreviewInput): Promise<NestingRun> {
  const adminClient = createSupabaseServiceRoleClient();
  const ids = Array.from(new Set(input.orderItemIds));

  const { data: items, error } = await adminClient
    .from('order_items')
    .select(
      'id, order_id, model_slug, material_code, width_mm, depth_mm, height_mm, lid_style, qty, customization_json',
    )
    .in('id', ids);

  if (error) throw new Error(error.message);
  if (!items || items.length !== ids.length) {
    throw new Error('Um ou mais itens selecionados não foram encontrados.');
  }

  const materialCodes = new Set(items.map((i) => i.material_code));
  if (materialCodes.size > 1) {
    throw new Error('Selecione itens de um único material por lote de corte.');
  }

  const orderIds = Array.from(new Set(items.map((i) => i.order_id)));
  const { data: orders, error: ordersError } = await adminClient
    .from('orders')
    .select('id, status')
    .in('id', orderIds)
    .is('deleted_at', null);

  if (ordersError) throw new Error(ordersError.message);
  if (!orders || orders.length !== orderIds.length) {
    throw new Error('Pedido não encontrado para um dos itens selecionados.');
  }
  const ineligible = orders.find((o) => !ELIGIBLE_ORDER_STATUSES.includes(o.status));
  if (ineligible) {
    throw new Error(
      `O pedido #${ineligible.id} não está pago/na fila de corte (status: ${ineligible.status}).`,
    );
  }

  const materialCode = items[0]!.material_code;
  const [material, shopConfig] = await Promise.all([
    getMaterialByCodeAdmin(materialCode),
    getShopConfigAdmin(),
  ]);
  if (!material) throw new Error(`Material "${materialCode}" não encontrado.`);

  const defaults = getDefaultNestSheet(material.cadType, shopConfig.sheetConfig);
  const sheet: NestSheetConfig = {
    widthMm: input.sheet?.widthMm ?? defaults.widthMm,
    heightMm: input.sheet?.heightMm ?? defaults.heightMm,
    marginMm: input.sheet?.marginMm ?? defaults.marginMm,
    gapMm: input.sheet?.gapMm ?? defaults.gapMm,
  };

  // Folha "infinita" para o CAD: o encaixe real na chapa é decidido pelo nesting.
  const unboundedSheet: SheetConfig = {
    paperSheetWidthMm: 100000,
    paperSheetHeightMm: 100000,
    paperMarginMm: 0,
    mdfMaxWidthMm: 100000,
    mdfMaxHeightMm: 100000,
    minTextHeightMm: shopConfig.sheetConfig.minTextHeightMm,
  };

  const parts: NestablePart[] = [];
  const previewItems: CutBatchPreviewDto['items'] = [];
  const itemQty: NestingRun['itemQty'] = [];

  for (const item of items) {
    const { textEngravings, logoEngravings } = parseOrderItemEngravings(item.customization_json);
    const design = generateBoxCadDesign(
      {
        modelSlug: item.model_slug as BoxModelSlug,
        materialCode: item.material_code,
        widthMm: item.width_mm,
        depthMm: item.depth_mm,
        heightMm: item.height_mm,
        lidStyle: item.lid_style as LidStyle,
        qty: item.qty,
        textEngravings,
        logoEngravings,
      },
      { materialOverride: material, sheetConfig: unboundedSheet },
    );

    const blocking = design.issues.find((i) => i.severity === 'error');
    if (blocking) {
      throw new Error(`Pedido #${item.order_id}: ${blocking.message}`);
    }

    const label = `#${item.order_id} ${getBoxModelBySlug(item.model_slug as BoxModelSlug).name} ${item.width_mm}×${item.depth_mm}×${item.height_mm}`;
    parts.push(
      ...extractNestableParts(
        { orderItemId: item.id, orderId: item.order_id, label, design, qty: item.qty },
        input.mdfMode,
      ),
    );
    previewItems.push({ orderItemId: item.id, orderId: item.order_id, label, qty: item.qty });
    itemQty.push({ orderItemId: item.id, orderId: item.order_id, qty: item.qty });

    if (parts.length > MAX_PARTS_PER_BATCH) {
      throw new Error(
        `O lote excede o limite de ${MAX_PARTS_PER_BATCH} peças. Reduza a seleção de pedidos.`,
      );
    }
  }

  const result = nestParts(parts, sheet);

  return {
    preview: {
      materialCode,
      materialName: material.name,
      cadType: material.cadType,
      mdfMode: input.mdfMode,
      sheet,
      sheets: result.sheets,
      unplaced: result.unplaced.map((u) => ({ label: u.label, reason: u.reason })),
      totalParts: parts.length,
      totalUtilizationPct: result.totalUtilizationPct,
      items: previewItems,
    },
    partsById: new Map(parts.map((p) => [p.id, p])),
    orderIds,
    itemQty,
    materialCode,
  };
}

/**
 * Simula o encaixe dos itens selecionados em chapas (somente em memória).
 */
export async function simulateCutBatch(input: PreviewInput): Promise<CutBatchPreviewDto> {
  const run = await runNesting(input);
  return run.preview;
}

function mapBatchRow(row: {
  id: string;
  material_code: string;
  mdf_mode: string;
  sheet_width_mm: number;
  sheet_height_mm: number;
  margin_mm: number;
  gap_mm: number;
  status: string;
  sheets_count: number;
  total_parts: number;
  utilization_pct: number;
  created_at: string;
}): CutBatchRecord {
  return {
    id: row.id,
    materialCode: row.material_code,
    mdfMode: row.mdf_mode === 'by_box' ? 'by_box' : 'by_part',
    sheetWidthMm: Number(row.sheet_width_mm),
    sheetHeightMm: Number(row.sheet_height_mm),
    marginMm: Number(row.margin_mm),
    gapMm: Number(row.gap_mm),
    status: row.status as CutBatchStatus,
    sheetsCount: row.sheets_count,
    totalParts: row.total_parts,
    utilizationPct: Number(row.utilization_pct),
    createdAt: row.created_at,
  };
}

const BATCH_COLUMNS =
  'id, material_code, mdf_mode, sheet_width_mm, sheet_height_mm, margin_mm, gap_mm, status, sheets_count, total_parts, utilization_pct, created_at';

function sheetFileName(batchId: string, sheetIndex: number, materialCode: string): string {
  const mat = materialCode.toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  return `LOTE_${batchId.slice(0, 8)}_CHAPA_${String(sheetIndex).padStart(2, '0')}_${mat}.dxf`;
}

/**
 * Persiste o lote, gera um `.DXF` R12 unificado por chapa no bucket privado e,
 * opcionalmente, move os pedidos pagos para `Em Corte`.
 */
export async function createCutBatch(
  actorId: string,
  input: CreateInput,
): Promise<{ batchId: string }> {
  const run = await runNesting(input);
  const { preview } = run;

  if (preview.unplaced.length > 0) {
    throw new Error(preview.unplaced[0]!.reason);
  }
  if (preview.sheets.length === 0) {
    throw new Error('Nenhuma peça para posicionar.');
  }

  const adminClient = createSupabaseServiceRoleClient();
  const { data: batch, error: batchError } = await adminClient
    .from('cut_batches')
    .insert({
      created_by: actorId,
      material_code: run.materialCode,
      mdf_mode: input.mdfMode,
      sheet_width_mm: preview.sheet.widthMm,
      sheet_height_mm: preview.sheet.heightMm,
      margin_mm: preview.sheet.marginMm,
      gap_mm: preview.sheet.gapMm,
      status: input.moveOrdersToCutting ? 'in_cutting' : 'draft',
      sheets_count: preview.sheets.length,
      total_parts: preview.totalParts,
      utilization_pct: preview.totalUtilizationPct,
    })
    .select('id')
    .single();

  if (batchError || !batch) {
    throw new Error(batchError?.message ?? 'Falha ao criar o lote de corte.');
  }

  const uploadedPaths: string[] = [];
  try {
    const { error: itemsError } = await adminClient.from('cut_batch_items').insert(
      run.itemQty.map((i) => ({
        batch_id: batch.id,
        order_item_id: i.orderItemId,
        order_id: i.orderId,
        qty: i.qty,
      })),
    );
    if (itemsError) throw new Error(itemsError.message);

    const sheetRows = [];
    for (const sheet of preview.sheets) {
      const dxf = buildSheetUnifiedDxf(sheet, run.partsById);
      const fileName = sheetFileName(batch.id, sheet.index, run.materialCode);
      const storagePath = `batches/${batch.id}/${fileName}`;
      const { error: uploadError } = await adminClient.storage
        .from(DXF_BUCKET)
        .upload(storagePath, Buffer.from(dxf, 'utf8'), {
          contentType: 'application/dxf',
          upsert: true,
        });
      if (uploadError) {
        throw new Error(`Falha ao gravar .DXF da chapa ${sheet.index}: ${uploadError.message}`);
      }
      uploadedPaths.push(storagePath);
      sheetRows.push({
        batch_id: batch.id,
        sheet_index: sheet.index,
        utilization_pct: sheet.utilizationPct,
        parts_count: sheet.placements.length,
        placements_json: sheet.placements as unknown as NonNullable<Json>,
        dxf_storage_path: storagePath,
      });
    }

    const { error: sheetsError } = await adminClient.from('cut_batch_sheets').insert(sheetRows);
    if (sheetsError) throw new Error(sheetsError.message);

    if (input.moveOrdersToCutting) {
      await moveOrdersToCutting(run.orderIds);
    }
  } catch (err) {
    if (uploadedPaths.length > 0) {
      await adminClient.storage.from(DXF_BUCKET).remove(uploadedPaths);
    }
    await adminClient.from('cut_batches').delete().eq('id', batch.id);
    throw err;
  }

  return { batchId: batch.id };
}

async function moveOrdersToCutting(orderIds: number[]): Promise<void> {
  if (orderIds.length === 0) return;
  const adminClient = createSupabaseServiceRoleClient();
  const { error } = await adminClient
    .from('orders')
    .update({ status: 'cutting' })
    .in('id', orderIds)
    .eq('status', 'paid');
  if (error) throw new Error(error.message);
}

/**
 * Lista paginada de lotes (histórico).
 */
export async function listCutBatches(
  page: number,
): Promise<{ batches: CutBatchRecord[]; totalCount: number; page: number; pageSize: number }> {
  const adminClient = createSupabaseServiceRoleClient();
  const from = (Math.max(1, page) - 1) * BATCH_PAGE_SIZE;
  const { data, count, error } = await adminClient
    .from('cut_batches')
    .select(BATCH_COLUMNS, { count: 'exact' })
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .range(from, from + BATCH_PAGE_SIZE - 1);

  if (error) throw new Error(error.message);
  return {
    batches: (data ?? []).map(mapBatchRow),
    totalCount: count ?? 0,
    page: Math.max(1, page),
    pageSize: BATCH_PAGE_SIZE,
  };
}

/**
 * Detalhes de um lote com itens e chapas.
 */
export async function getCutBatchDetail(batchId: string): Promise<CutBatchDetail> {
  const adminClient = createSupabaseServiceRoleClient();
  const [batchRes, itemsRes, sheetsRes] = await Promise.all([
    adminClient
      .from('cut_batches')
      .select(BATCH_COLUMNS)
      .eq('id', batchId)
      .is('deleted_at', null)
      .maybeSingle(),
    adminClient
      .from('cut_batch_items')
      .select('order_item_id, order_id, qty')
      .eq('batch_id', batchId),
    adminClient
      .from('cut_batch_sheets')
      .select('sheet_index, utilization_pct, parts_count, placements_json, dxf_storage_path')
      .eq('batch_id', batchId)
      .order('sheet_index', { ascending: true }),
  ]);

  if (batchRes.error) throw new Error(batchRes.error.message);
  if (!batchRes.data) throw new Error('Lote de corte não encontrado.');
  if (itemsRes.error) throw new Error(itemsRes.error.message);
  if (sheetsRes.error) throw new Error(sheetsRes.error.message);

  return {
    ...mapBatchRow(batchRes.data),
    items: (itemsRes.data ?? []).map((i) => ({
      orderItemId: i.order_item_id,
      orderId: i.order_id,
      qty: i.qty,
    })),
    sheets: (sheetsRes.data ?? []).map((s) => ({
      index: s.sheet_index,
      utilizationPct: Number(s.utilization_pct),
      partsCount: s.parts_count,
      placements: s.placements_json as unknown as NestPlacement[],
      hasDxf: Boolean(s.dxf_storage_path),
    })),
  };
}

/**
 * Gera URL assinada (60s) para baixar o `.DXF` de uma chapa do lote.
 */
export async function signCutBatchSheetDownload(
  batchId: string,
  sheetIndex: number,
): Promise<{ signedUrl: string; fileName: string; expiresInSeconds: number }> {
  const adminClient = createSupabaseServiceRoleClient();
  const { data: sheet, error } = await adminClient
    .from('cut_batch_sheets')
    .select('dxf_storage_path')
    .eq('batch_id', batchId)
    .eq('sheet_index', sheetIndex)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!sheet?.dxf_storage_path) throw new Error('Chapa ou arquivo .DXF não encontrado.');

  const fileName = sheet.dxf_storage_path.split('/').pop() ?? `chapa_${sheetIndex}.dxf`;
  const { data: signed, error: signError } = await adminClient.storage
    .from(DXF_BUCKET)
    .createSignedUrl(sheet.dxf_storage_path, SIGNED_URL_EXPIRY_SECONDS, { download: fileName });

  if (signError || !signed?.signedUrl) {
    throw new Error(signError?.message ?? 'Não foi possível gerar a URL assinada do .DXF.');
  }
  return { signedUrl: signed.signedUrl, fileName, expiresInSeconds: SIGNED_URL_EXPIRY_SECONDS };
}

/**
 * Monta o `.ZIP` com todos os `.DXF` das chapas e um `RESUMO_LOTE.txt`.
 */
export async function buildCutBatchZip(
  batchId: string,
): Promise<{ buffer: Buffer; fileName: string }> {
  const detail = await getCutBatchDetail(batchId);
  const adminClient = createSupabaseServiceRoleClient();

  const { data: sheetPaths, error } = await adminClient
    .from('cut_batch_sheets')
    .select('sheet_index, dxf_storage_path')
    .eq('batch_id', batchId)
    .order('sheet_index', { ascending: true });
  if (error) throw new Error(error.message);

  const entries: { name: string; data: Uint8Array }[] = [];
  for (const row of sheetPaths ?? []) {
    if (!row.dxf_storage_path) continue;
    const { data: file, error: downloadError } = await adminClient.storage
      .from(DXF_BUCKET)
      .download(row.dxf_storage_path);
    if (downloadError || !file) {
      throw new Error(`Falha ao ler .DXF da chapa ${row.sheet_index}.`);
    }
    entries.push({
      name: row.dxf_storage_path.split('/').pop() ?? `chapa_${row.sheet_index}.dxf`,
      data: new Uint8Array(await file.arrayBuffer()),
    });
  }

  const lines: string[] = [
    `LOTE DE CORTE ${detail.id}`,
    `Material: ${detail.materialCode}`,
    `Chapa: ${detail.sheetWidthMm} x ${detail.sheetHeightMm} mm (margem ${detail.marginMm} mm, espaçamento ${detail.gapMm} mm)`,
    `Modo MDF: ${detail.mdfMode === 'by_part' ? 'por peça' : 'caixa completa'}`,
    `Chapas: ${detail.sheetsCount} | Peças: ${detail.totalParts} | Aproveitamento médio: ${detail.utilizationPct.toFixed(1)}%`,
    '',
  ];
  for (const sheet of detail.sheets) {
    lines.push(
      `CHAPA ${sheet.index} — ${sheet.partsCount} peça(s) — aproveitamento ${sheet.utilizationPct.toFixed(1)}%`,
    );
    const counts = new Map<string, number>();
    for (const p of sheet.placements) counts.set(p.label, (counts.get(p.label) ?? 0) + 1);
    for (const [label, count] of counts) lines.push(`  ${count}x ${label}`);
    lines.push('');
  }
  entries.push({
    name: 'RESUMO_LOTE.txt',
    data: new Uint8Array(Buffer.from(lines.join('\r\n'), 'utf8')),
  });

  return {
    buffer: buildZip(entries),
    fileName: `LOTE_${detail.id.slice(0, 8)}_${detail.materialCode.toUpperCase()}.zip`,
  };
}

/**
 * Atualiza o status do lote. `mark_cutting` também move os pedidos pagos para `Em Corte`.
 */
export async function updateCutBatchStatus(
  batchId: string,
  action: 'mark_cutting' | 'mark_done' | 'cancel',
): Promise<void> {
  const adminClient = createSupabaseServiceRoleClient();
  const { data: batch, error } = await adminClient
    .from('cut_batches')
    .select('id, status')
    .eq('id', batchId)
    .is('deleted_at', null)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!batch) throw new Error('Lote de corte não encontrado.');
  if (batch.status === 'done' || batch.status === 'canceled') {
    throw new Error('Lote já finalizado ou cancelado: status não pode ser alterado.');
  }

  const nextStatus: CutBatchStatus =
    action === 'mark_cutting' ? 'in_cutting' : action === 'mark_done' ? 'done' : 'canceled';

  if (action === 'mark_cutting') {
    const { data: items, error: itemsError } = await adminClient
      .from('cut_batch_items')
      .select('order_id')
      .eq('batch_id', batchId);
    if (itemsError) throw new Error(itemsError.message);
    await moveOrdersToCutting(Array.from(new Set((items ?? []).map((i) => i.order_id))));
  }

  const { error: updateError } = await adminClient
    .from('cut_batches')
    .update({ status: nextStatus })
    .eq('id', batchId);
  if (updateError) throw new Error(updateError.message);
}
