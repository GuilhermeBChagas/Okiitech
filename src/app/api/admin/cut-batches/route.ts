import { type NextRequest, NextResponse } from 'next/server';
import { createCutBatch, listCutBatches } from '@/features/admin/services/cut-batch-service';
import { createCutBatchSchema } from '@/features/admin/types';
import { assertPermission, ForbiddenError, resolveActorFromServer } from '@/lib/rbac/guard';

/**
 * Histórico paginado de lotes de corte (`cut_batches.view`).
 */
export async function GET(request: NextRequest) {
  try {
    const actor = await resolveActorFromServer();
    assertPermission(actor, 'cut_batches.view');

    const page = Math.max(
      1,
      Number.parseInt(new URL(request.url).searchParams.get('page') ?? '1', 10) || 1,
    );
    const result = await listCutBatches(page);
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : 'Erro ao listar lotes de corte.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

/**
 * Cria o lote, gera os `.DXF` unificados por chapa e (opcional) move pedidos para Em Corte.
 * Exige `cut_batches.manage` e `dxf.generate`.
 */
export async function POST(request: NextRequest) {
  try {
    const actor = await resolveActorFromServer();
    assertPermission(actor, 'cut_batches.manage');
    assertPermission(actor, 'dxf.generate');

    const body = await request.json().catch(() => null);
    const parsed = createCutBatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Payload inválido para criar o lote.' }, { status: 400 });
    }

    if (parsed.data.moveOrdersToCutting) {
      assertPermission(actor, 'orders.update_status');
    }

    const { batchId } = await createCutBatch(actor!.id, parsed.data);
    return NextResponse.json({ batchId }, { status: 201 });
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : 'Erro ao criar lote de corte.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
