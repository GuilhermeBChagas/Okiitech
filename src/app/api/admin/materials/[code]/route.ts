import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { materialUpdateSchema } from '@/features/admin/types';
import { assertPermission, ForbiddenError, resolveActorFromServer } from '@/lib/rbac/guard';
import { mapMaterialRowToSpec } from '@/lib/supabase/catalog-server';
import { createSupabaseServiceRoleClient } from '@/lib/supabase/server';

const MATERIAL_COLUMNS =
  'code, name, cad_type, thickness_mm, kerf_mm, crease_mode, crease_dash_mm, crease_gap_mm, cost_per_m2, weight_kg_m2, laser_speed_mm_s, min_qty, min_unit_price, safe_margin_mm, swatch_hex, burn_hex, active, updated_at' as const;

export async function PATCH(request: Request, context: { params: Promise<{ code: string }> }) {
  try {
    const actor = await resolveActorFromServer();
    assertPermission(actor, 'materials.calibrate');

    const { code } = await context.params;
    const body = await request.json();
    const parsed = materialUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Parâmetros de calibração inválidos.', details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const adminClient = createSupabaseServiceRoleClient();
    const { data, error } = await adminClient
      .from('materials')
      .update({
        name: parsed.data.name,
        thickness_mm: parsed.data.thicknessMm,
        kerf_mm: parsed.data.kerfMm,
        crease_mode: parsed.data.creaseMode,
        crease_dash_mm: parsed.data.creaseDashMm,
        crease_gap_mm: parsed.data.creaseGapMm,
        cost_per_m2: parsed.data.costPerM2,
        weight_kg_m2: parsed.data.weightKgM2,
        laser_speed_mm_s: parsed.data.laserSpeedMmS,
        min_qty: parsed.data.minQty,
        min_unit_price: parsed.data.minUnitPrice,
        safe_margin_mm: parsed.data.safeMarginMm,
        active: parsed.data.active,
      })
      .eq('code', code)
      .select(MATERIAL_COLUMNS)
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? 'Material não encontrado.');
    }

    revalidatePath('/');
    revalidatePath('/estudio/[modelo]', 'page');
    revalidatePath('/admin/materiais');

    return NextResponse.json({ material: mapMaterialRowToSpec(data) });
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : 'Erro ao calibrar material.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
