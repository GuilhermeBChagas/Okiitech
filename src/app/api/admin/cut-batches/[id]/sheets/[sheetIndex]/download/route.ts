import { NextResponse } from 'next/server';
import { z } from 'zod';
import { signCutBatchSheetDownload } from '@/features/admin/services/cut-batch-service';
import { assertPermission, ForbiddenError, resolveActorFromServer } from '@/lib/rbac/guard';

const paramsSchema = z.object({
  id: z.string().uuid(),
  sheetIndex: z.coerce.number().int().min(1).max(10000),
});

/**
 * Retorna URL assinada (60s) do `.DXF` unificado de uma chapa.
 * Exige `cut_batches.view` e `dxf.download`.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; sheetIndex: string }> },
) {
  try {
    const actor = await resolveActorFromServer();
    assertPermission(actor, 'cut_batches.view');
    assertPermission(actor, 'dxf.download');

    const parsed = paramsSchema.safeParse(await context.params);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Parâmetros inválidos.' }, { status: 400 });
    }

    const result = await signCutBatchSheetDownload(parsed.data.id, parsed.data.sheetIndex);
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : 'Erro ao preparar download da chapa.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
