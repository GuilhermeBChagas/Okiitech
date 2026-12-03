import { NextResponse } from 'next/server';
import { z } from 'zod';
import { generateAndSignOrderItemDxf } from '@/features/admin/services/order-dxf-service';
import { assertPermission, ForbiddenError, resolveActorFromServer } from '@/lib/rbac/guard';

const paramsSchema = z.object({
  itemId: z.string().uuid(),
});

/**
 * Rota privada para download de `.DXF` R12 de um item de pedido.
 * Exige permissão `dxf.download` e retorna URL assinada válida por 60 segundos.
 */
export async function POST(_request: Request, context: { params: Promise<{ itemId: string }> }) {
  try {
    const actor = await resolveActorFromServer();
    assertPermission(actor, 'dxf.download');

    const rawParams = await context.params;
    const parsed = paramsSchema.safeParse(rawParams);
    if (!parsed.success) {
      return NextResponse.json({ error: 'ID do item inválido.' }, { status: 400 });
    }

    const result = await generateAndSignOrderItemDxf(parsed.data.itemId);
    return NextResponse.json(result, {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : 'Erro ao preparar download do DXF.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
