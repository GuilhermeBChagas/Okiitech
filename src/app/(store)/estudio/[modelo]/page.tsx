import { notFound } from 'next/navigation';
import { BOX_MODELS } from '@/config/app';
import { StudioWorkspace } from '@/features/studio/components/studio-workspace';
import type { BoxModelSlug } from '@/lib/cad/types';
import { hasPermission, resolveActorFromServer } from '@/lib/rbac/guard';
import { getActiveMaterialsServer, getPublicShopConfigServer } from '@/lib/supabase/catalog-server';

export const dynamic = 'force-dynamic';

export default async function StudioPage({ params }: { params: Promise<{ modelo: string }> }) {
  const { modelo } = await params;
  const isValid = BOX_MODELS.some((m) => m.slug === modelo);
  if (!isValid) {
    notFound();
  }

  const [actor, materials, shopConfig] = await Promise.all([
    resolveActorFromServer(),
    getActiveMaterialsServer(),
    getPublicShopConfigServer(),
  ]);
  const canExportDxf = hasPermission(actor, 'dxf.generate');

  return (
    <StudioWorkspace
      initialModelSlug={modelo as BoxModelSlug}
      hasDxfExportAccess={canExportDxf}
      materials={materials}
      sheetConfig={shopConfig.sheetConfig}
      pricingSettings={shopConfig.pricingSettings}
    />
  );
}
