import { type NextRequest, NextResponse } from 'next/server';
import { simulateCutBatch } from '@/features/admin/services/cut-batch-service';
import { cutBatchPreviewSchema } from '@/features/admin/types';
import { assertPermission, ForbiddenError, resolveActorFromServer } from '@/lib/rbac/guard';

/**
 * Simula o encaixe (nesting 2D) dos itens selecionados em chapas, sem gravar nada.
 * Exige `cut_batches.view`.
 */
export async function POST(request: NextRequest) {
  try {
    const actor = await resolveActorFromServer();
    assertPermission(actor, 'cut_batches.view');

    const body = await request.json().catch(() => null);
    const parsed = cutBatchPreviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Payload inválido para o plano de corte.' },
        { status: 400 },
      );
    }

    const preview = await simulateCutBatch(parsed.data);
    return NextResponse.json({ preview }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : 'Erro ao simular o plano de corte.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
