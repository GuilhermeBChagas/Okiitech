import { notFound } from 'next/navigation';
import { BOX_MODELS } from '@/config/app';
import { StudioWorkspace } from '@/features/studio/components/studio-workspace';
import { parseStudioQueryParams } from '@/features/studio/lib/studio-presets';
import type { BoxModelSlug } from '@/lib/cad/types';
import { hasPermission, resolveActorFromServer } from '@/lib/rbac/guard';
import { getActiveMaterialsServer, getPublicShopConfigServer } from '@/lib/supabase/catalog-server';

export const dynamic = 'force-dynamic';

export default async function StudioPage({
  params,
  searchParams,
}: {
  params: Promise<{ modelo: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ modelo }, resolvedSearch] = await Promise.all([params, searchParams]);
  const isValid = BOX_MODELS.some((m) => m.slug === modelo);
  if (!isValid) {
    notFound();
  }

  const parsedQuery = parseStudioQueryParams(resolvedSearch);

  const [actor, materials, shopConfig] = await Promise.all([
    resolveActorFromServer(),
    getActiveMaterialsServer(),
    getPublicShopConfigServer(),
  ]);
  const canExportDxf = hasPermission(actor, 'dxf.generate');

  return (
    <StudioWorkspace
      initialModelSlug={modelo as BoxModelSlug}
      initialPreset={parsedQuery.initialPreset}
      editCartItemId={parsedQuery.editCartItemId}
      pixDiscountPercent={shopConfig.pixDiscountPercent}
      hasDxfExportAccess={canExportDxf}
      materials={materials}
      sheetConfig={shopConfig.sheetConfig}
      pricingSettings={shopConfig.pricingSettings}
    />
  );
}
