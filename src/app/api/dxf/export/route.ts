import { type NextRequest, NextResponse } from 'next/server';
import { exportBoxToDxf } from '@/lib/cad';
import { cadRequestSchema } from '@/lib/cad/types';
import { assertPermission, ForbiddenError, resolveActorFromRequest } from '@/lib/rbac/guard';

/**
 * Rota privada para exportação de arquivo `.DXF` R12 calibrado para o SmartCarve.
 * Protegida por RBAC Default Deny (`dxf.generate`). Nunca exposta a clientes finais.
 */
export async function POST(request: NextRequest) {
  try {
    const actor = resolveActorFromRequest(request);
    assertPermission(actor, 'dxf.generate');

    const body = await request.json();
    const parsed = cadRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Parâmetros CAD inválidos.', details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const { dxfContent, fileName } = exportBoxToDxf(parsed.data, 'CADLAB');

    return new NextResponse(dxfContent, {
      status: 200,
      headers: {
        'Content-Type': 'application/dxf; charset=utf-8',
        'Content-Disposition': `attachment; filename="${fileName}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : 'Erro ao exportar DXF.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
