import { EmptyState } from '@/components/ui/empty-state';
import { DEFAULT_MATERIALS } from '@/config/app';
import { MaterialsCalibrationPanel } from '@/features/admin/components/materials-calibration-panel';
import { hasPermission, resolveActorFromServer } from '@/lib/rbac/guard';
import { mapMaterialRowToSpec } from '@/lib/supabase/catalog-server';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { createSupabaseServiceRoleClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function AdminMaterialsPage() {
  const actor = await resolveActorFromServer();
  if (!hasPermission(actor, 'materials.calibrate')) {
    return (
      <EmptyState
        title="403 — Acesso Restrito"
        description="Você não possui a permissão materials.calibrate."
      />
    );
  }

  let materials = [...DEFAULT_MATERIALS];
  if (isSupabaseConfigured()) {
    try {
      const adminClient = createSupabaseServiceRoleClient();
      const { data } = await adminClient
        .from('materials')
        .select(
          'code, name, cad_type, thickness_mm, kerf_mm, crease_mode, crease_dash_mm, crease_gap_mm, cost_per_m2, weight_kg_m2, laser_speed_mm_s, min_qty, min_unit_price, safe_margin_mm, swatch_hex, burn_hex, active, updated_at',
        )
        .order('code', { ascending: true });
      if (data && data.length > 0) {
        materials = data.map(mapMaterialRowToSpec);
      }
    } catch {
      // Fallback para DEFAULT_MATERIALS se banco estiver offline
    }
  }

  return <MaterialsCalibrationPanel initialMaterials={materials} />;
}
