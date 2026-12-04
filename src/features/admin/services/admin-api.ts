import type { MaterialSpec } from '@/lib/cad/types';
import type {
  AdminOrderRecord,
  CutBatchDetail,
  CutBatchPreviewDto,
  CutBatchRecord,
  RbacStatePayload,
  SystemSettingsValues,
} from '../types';

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error ?? `Erro HTTP ${res.status}`);
  }
  return data;
}

export async function fetchAdminOrders(params: {
  page: number;
  status: string;
}): Promise<{ orders: AdminOrderRecord[]; totalCount: number; page: number; pageSize: number }> {
  const qs = new URLSearchParams({
    page: String(params.page),
    status: params.status,
  });
  const res = await fetch(`/api/admin/orders?${qs.toString()}`, { cache: 'no-store' });
  return parseJsonOrThrow(res);
}

export async function createAdminTestOrder(): Promise<{ orderId: number }> {
  const res = await fetch('/api/admin/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  return parseJsonOrThrow(res);
}

export async function updateAdminOrderStatus(
  orderId: number,
  payload: { status: string; trackingCode: string | null },
): Promise<{ ok: true }> {
  const res = await fetch(`/api/admin/orders/${orderId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function requestOrderItemDxfSignedUrl(
  itemId: string,
): Promise<{ signedUrl: string; fileName: string; expiresInSeconds: number }> {
  const res = await fetch(`/api/dxf/orders/${itemId}/download`, {
    method: 'POST',
  });
  return parseJsonOrThrow(res);
}

export async function updateAdminMaterial(
  code: string,
  payload: Omit<MaterialSpec, 'code' | 'cadType' | 'swatchHex' | 'burnHex'>,
): Promise<{ material: MaterialSpec }> {
  const res = await fetch(`/api/admin/materials/${encodeURIComponent(code)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function updateAdminSettings(payload: SystemSettingsValues): Promise<{ ok: true }> {
  const res = await fetch('/api/admin/settings', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function fetchAdminRbacState(): Promise<RbacStatePayload> {
  const res = await fetch('/api/admin/rbac', { cache: 'no-store' });
  return parseJsonOrThrow(res);
}

export async function createAdminRole(payload: {
  code: string;
  name: string;
  description: string;
}): Promise<{ ok: true }> {
  const res = await fetch('/api/admin/rbac', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function toggleAdminRolePermission(payload: {
  roleCode: string;
  permissionKey: string;
  enabled: boolean;
}): Promise<{ ok: true }> {
  const res = await fetch('/api/admin/rbac', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'toggle_permission', ...payload }),
  });
  return parseJsonOrThrow(res);
}

export async function updateAdminUserRole(payload: {
  userId: string;
  roleCode: string;
}): Promise<{ ok: true }> {
  const res = await fetch('/api/admin/rbac', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'update_user_role', ...payload }),
  });
  return parseJsonOrThrow(res);
}

export interface CutBatchRequestPayload {
  orderItemIds: string[];
  mdfMode: 'by_part' | 'by_box';
  sheet?: Partial<{ widthMm: number; heightMm: number; marginMm: number; gapMm: number }>;
}

export async function previewCutBatch(
  payload: CutBatchRequestPayload,
): Promise<{ preview: CutBatchPreviewDto }> {
  const res = await fetch('/api/admin/cut-batches/preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function createCutBatchRequest(
  payload: CutBatchRequestPayload & { moveOrdersToCutting: boolean },
): Promise<{ batchId: string }> {
  const res = await fetch('/api/admin/cut-batches', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function fetchCutBatches(page: number): Promise<{
  batches: CutBatchRecord[];
  totalCount: number;
  page: number;
  pageSize: number;
}> {
  const res = await fetch(`/api/admin/cut-batches?page=${page}`, { cache: 'no-store' });
  return parseJsonOrThrow(res);
}

export async function fetchCutBatchDetail(id: string): Promise<{ batch: CutBatchDetail }> {
  const res = await fetch(`/api/admin/cut-batches/${id}`, { cache: 'no-store' });
  return parseJsonOrThrow(res);
}

export async function updateCutBatchRequest(
  id: string,
  action: 'mark_cutting' | 'mark_done' | 'cancel',
): Promise<{ ok: true }> {
  const res = await fetch(`/api/admin/cut-batches/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action }),
  });
  return parseJsonOrThrow(res);
}

export async function requestCutBatchSheetSignedUrl(
  id: string,
  sheetIndex: number,
): Promise<{ signedUrl: string; fileName: string; expiresInSeconds: number }> {
  const res = await fetch(`/api/admin/cut-batches/${id}/sheets/${sheetIndex}/download`, {
    cache: 'no-store',
  });
  return parseJsonOrThrow(res);
}

/** URL do `.ZIP` completo do lote (download direto autenticado por cookie). */
export function getCutBatchZipUrl(id: string): string {
  return `/api/admin/cut-batches/${id}/zip`;
}
