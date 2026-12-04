import { type NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  getCutBatchDetail,
  updateCutBatchStatus,
} from '@/features/admin/services/cut-batch-service';
import { updateCutBatchSchema } from '@/features/admin/types';
import { assertPermission, ForbiddenError, resolveActorFromServer } from '@/lib/rbac/guard';

const paramsSchema = z.object({ id: z.string().uuid() });

function errorResponse(err: unknown, fallback: string) {
  if (err instanceof ForbiddenError) {
    return NextResponse.json({ error: err.message }, { status: 403 });
  }
  return NextResponse.json(
    { error: err instanceof Error ? err.message : fallback },
    { status: 400 },
  );
}

/**
 * Detalhes de um lote (itens e chapas). Exige `cut_batches.view`.
 */
export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await resolveActorFromServer();
    assertPermission(actor, 'cut_batches.view');

    const parsed = paramsSchema.safeParse(await context.params);
    if (!parsed.success) {
      return NextResponse.json({ error: 'ID do lote inválido.' }, { status: 400 });
    }

    const batch = await getCutBatchDetail(parsed.data.id);
    return NextResponse.json({ batch }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return errorResponse(err, 'Erro ao carregar lote de corte.');
  }
}

/**
 * Atualiza o status do lote (`mark_cutting` move pedidos pagos para Em Corte).
 * Exige `cut_batches.manage` e, para mover pedidos, `orders.update_status`.
 */
export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await resolveActorFromServer();
    assertPermission(actor, 'cut_batches.manage');

    const parsedParams = paramsSchema.safeParse(await context.params);
    if (!parsedParams.success) {
      return NextResponse.json({ error: 'ID do lote inválido.' }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    const parsedBody = updateCutBatchSchema.safeParse(body);
    if (!parsedBody.success) {
      return NextResponse.json({ error: 'Ação inválida para o lote.' }, { status: 400 });
    }

    if (parsedBody.data.action === 'mark_cutting') {
      assertPermission(actor, 'orders.update_status');
    }

    await updateCutBatchStatus(parsedParams.data.id, parsedBody.data.action);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorResponse(err, 'Erro ao atualizar lote de corte.');
  }
}
