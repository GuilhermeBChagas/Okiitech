import { type NextRequest, NextResponse } from 'next/server';
import { exportBoxToDxf } from '@/lib/cad';
import { cadRequestSchema } from '@/lib/cad/types';
import { assertPermission, ForbiddenError, resolveActorFromServer } from '@/lib/rbac/guard';
import { getMaterialByCodeServer, getPublicShopConfigServer } from '@/lib/supabase/catalog-server';

/**
 * Rota privada para exportação de arquivo `.DXF` R12 calibrado para o SmartCarve.
 * Protegida por RBAC Default Deny (`dxf.generate`). Nunca exposta a clientes finais.
 */
export async function POST(request: NextRequest) {
  try {
    const actor = await resolveActorFromServer();
    assertPermission(actor, 'dxf.generate');

    const body = await request.json();
    const parsed = cadRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Parâmetros CAD inválidos.', details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const [materialOverride, shopConfig] = await Promise.all([
      getMaterialByCodeServer(parsed.data.materialCode),
      getPublicShopConfigServer(),
    ]);

    const { dxfContent, fileName } = exportBoxToDxf(parsed.data, 'CADLAB', {
      materialOverride,
      sheetConfig: shopConfig.sheetConfig,
    });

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
