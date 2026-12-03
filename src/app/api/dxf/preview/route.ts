import { type NextRequest, NextResponse } from 'next/server';
import { generateBoxCadDesign } from '@/lib/cad';
import { cadRequestSchema } from '@/lib/cad/types';
import { calculateQuote } from '@/lib/pricing';
import { assertPermission, ForbiddenError, resolveActorFromServer } from '@/lib/rbac/guard';
import { getMaterialByCodeServer, getPublicShopConfigServer } from '@/lib/supabase/catalog-server';

/**
 * Rota privada para prévia vetorial SVG, métricas CAD e simulação de preço/peso.
 * Protegida por RBAC Default Deny (`cad.lab`).
 */
export async function POST(request: NextRequest) {
  try {
    const actor = await resolveActorFromServer();
    assertPermission(actor, 'cad.lab');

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

    const design = generateBoxCadDesign(parsed.data, {
      materialOverride,
      sheetConfig: shopConfig.sheetConfig,
    });
    const quote = calculateQuote({
      material: design.material,
      boundingBoxMm: design.boundingBox,
      lengthsMm: design.lengthsMm,
      qty: parsed.data.qty,
      settings: shopConfig.pricingSettings,
    });

    return NextResponse.json({
      svgPreview: design.svgPreview,
      boundingBox: design.boundingBox,
      usableSheetMm: design.usableSheetMm,
      fitsSheet: design.fitsSheet,
      wasRotated90: design.wasRotated90,
      lengthsMm: design.lengthsMm,
      issues: design.issues,
      quote,
      entityCounts: {
        cutPolylines: design.layers.cut.length,
        creaseSegments: design.layers.crease.length,
        engravePolylines: design.layers.engrave.length,
      },
    });
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : 'Erro interno ao gerar prévia CAD.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
