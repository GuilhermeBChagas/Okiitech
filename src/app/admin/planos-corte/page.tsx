import { z } from 'zod';
import { EmptyState } from '@/components/ui/empty-state';
import { CutBatchPlannerPanel } from '@/features/admin/components/cut-batch-planner-panel';
import { getDefaultNestSheet } from '@/features/admin/services/cut-batch-service';
import { hasPermission, resolveActorFromServer } from '@/lib/rbac/guard';
import { getShopConfigAdmin } from '@/lib/supabase/catalog-server';

export const dynamic = 'force-dynamic';

const itemIdsSchema = z.array(z.string().uuid()).max(100);

export default async function AdminCutBatchesPage({
  searchParams,
}: {
  searchParams: Promise<{ itens?: string }>;
}) {
  const actor = await resolveActorFromServer();

  if (!hasPermission(actor, 'cut_batches.view')) {
    return (
      <EmptyState
        title="Sem permissão para planos de corte"
        description="Solicite ao administrador a permissão cut_batches.view no painel de permissões."
      />
    );
  }

  const { itens } = await searchParams;
  const parsedIds = itemIdsSchema.safeParse(
    (itens ?? '')
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean),
  );

  const shopConfig = await getShopConfigAdmin();

  return (
    <CutBatchPlannerPanel
      canManage={hasPermission(actor, 'cut_batches.manage') && hasPermission(actor, 'dxf.generate')}
      canDownloadDxf={hasPermission(actor, 'dxf.download')}
      canMoveOrders={hasPermission(actor, 'orders.update_status')}
      defaultSheets={{
        fold: getDefaultNestSheet('fold', shopConfig.sheetConfig),
        finger_joint: getDefaultNestSheet('finger_joint', shopConfig.sheetConfig),
      }}
      initialItemIds={parsedIds.success ? parsedIds.data : []}
    />
  );
}
