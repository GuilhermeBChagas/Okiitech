import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';
import { GET as downloadSheet } from '../[id]/sheets/[sheetIndex]/download/route';
import { GET as downloadZip } from '../[id]/zip/route';
import { POST as previewBatch } from '../preview/route';
import { POST as createBatch } from '../route';

vi.mock('@/lib/rbac/guard', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/rbac/guard')>();
  return {
    ...actual,
    resolveActorFromServer: vi.fn(async () => ({
      id: '3f6c2a56-1c1a-4d27-9a0e-8c9d6b2f5a11',
      role: 'operator',
      permissions: [],
    })),
  };
});

vi.mock('@/features/admin/services/cut-batch-service', () => ({
  buildCutBatchZip: vi.fn(),
  createCutBatch: vi.fn(),
  signCutBatchSheetDownload: vi.fn(),
  simulateCutBatch: vi.fn(),
}));

const batchId = '3f6c2a56-1c1a-4d27-9a0e-8c9d6b2f5a11';

describe('Rotas privadas de lotes de corte', () => {
  it('responde 403 sem cut_batches.view na prévia', async () => {
    const request = new NextRequest('http://localhost/api/admin/cut-batches/preview', {
      method: 'POST',
      body: JSON.stringify({ orderItemIds: [batchId] }),
      headers: { 'Content-Type': 'application/json' },
    });

    const response = await previewBatch(request);
    expect(response.status).toBe(403);
  });

  it('responde 403 sem cut_batches.manage ao criar lote', async () => {
    const request = new NextRequest('http://localhost/api/admin/cut-batches', {
      method: 'POST',
      body: JSON.stringify({ orderItemIds: [batchId] }),
      headers: { 'Content-Type': 'application/json' },
    });

    const response = await createBatch(request);
    expect(response.status).toBe(403);
  });

  it('responde 403 sem dxf.download para DXF e ZIP', async () => {
    const request = new Request('http://localhost');
    const params = Promise.resolve({ id: batchId, sheetIndex: '1' });

    const sheetResponse = await downloadSheet(request, { params });
    const zipResponse = await downloadZip(request, { params: Promise.resolve({ id: batchId }) });

    expect(sheetResponse.status).toBe(403);
    expect(zipResponse.status).toBe(403);
  });
});
