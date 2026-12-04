import { NextResponse } from 'next/server';
import { z } from 'zod';
import { buildCutBatchZip } from '@/features/admin/services/cut-batch-service';
import { assertPermission, ForbiddenError, resolveActorFromServer } from '@/lib/rbac/guard';

const paramsSchema = z.object({ id: z.string().uuid() });

/**
 * Download do `.ZIP` com todos os `.DXF` das chapas + `RESUMO_LOTE.txt`.
 * Exige `cut_batches.view` e `dxf.download`.
 */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await resolveActorFromServer();
    assertPermission(actor, 'cut_batches.view');
    assertPermission(actor, 'dxf.download');

    const parsed = paramsSchema.safeParse(await context.params);
    if (!parsed.success) {
      return NextResponse.json({ error: 'ID do lote inválido.' }, { status: 400 });
    }

    const { buffer, fileName } = await buildCutBatchZip(parsed.data.id);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${fileName}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : 'Erro ao gerar o pacote ZIP.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
