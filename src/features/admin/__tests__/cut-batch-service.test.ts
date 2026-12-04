import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockFrom } = vi.hoisted(() => ({ mockFrom: vi.fn() }));

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServiceRoleClient: () => ({ from: mockFrom }),
}));

import { getCutBatchDetail } from '../services/cut-batch-service';

interface QueryResponse {
  data: unknown;
  error: { message: string } | null;
}

interface MockQuery extends PromiseLike<QueryResponse> {
  select(): MockQuery;
  eq(): MockQuery;
  is(): MockQuery;
  order(): MockQuery;
  maybeSingle(): Promise<QueryResponse>;
}

function createQuery(response: QueryResponse): MockQuery {
  const promise = Promise.resolve(response);
  let query: MockQuery;
  query = {
    select: () => query,
    eq: () => query,
    is: () => query,
    order: () => query,
    maybeSingle: () => promise,
    // Supabase query builders são thenables.
    // biome-ignore lint/suspicious/noThenProperty: mock de builder do Supabase
    then: (onfulfilled, onrejected) => promise.then(onfulfilled, onrejected),
  };
  return query;
}

const batch = {
  id: '3f6c2a56-1c1a-4d27-9a0e-8c9d6b2f5a11',
  material_code: 'kraft',
  mdf_mode: 'by_part',
  sheet_width_mm: 660,
  sheet_height_mm: 960,
  margin_mm: 10,
  gap_mm: 4,
  status: 'draft',
  sheets_count: 0,
  total_parts: 0,
  utilization_pct: 0,
  created_at: '2026-12-04T00:00:00.000Z',
};

describe('getCutBatchDetail', () => {
  const responses: Record<string, QueryResponse> = {};

  beforeEach(() => {
    responses.cut_batches = { data: batch, error: null };
    responses.cut_batch_items = { data: [], error: null };
    responses.cut_batch_sheets = { data: [], error: null };
    mockFrom.mockImplementation((table: string) => createQuery(responses[table]!));
  });

  it.each([
    ['cut_batch_items', 'Falha ao carregar itens'],
    ['cut_batch_sheets', 'Falha ao carregar chapas'],
  ])('propaga erro de consulta em %s', async (table, message) => {
    responses[table] = { data: null, error: { message } };

    await expect(getCutBatchDetail(batch.id)).rejects.toThrow(message);
  });
});
