import { EmptyState } from '@/components/ui/empty-state';
import { OrderQueuePanel } from '@/features/admin/components/order-queue-panel';
import { hasPermission, resolveActorFromServer } from '@/lib/rbac/guard';

export const dynamic = 'force-dynamic';

export default async function AdminOrdersPage() {
  const actor = await resolveActorFromServer();

  if (!hasPermission(actor, 'orders.view')) {
    return (
      <EmptyState
        title="Sem permissão para visualizar pedidos"
        description="Solicite ao administrador a permissão orders.view no painel de permissões."
      />
    );
  }

  return (
    <OrderQueuePanel
      canUpdateStatus={hasPermission(actor, 'orders.update_status')}
      canDownloadDxf={hasPermission(actor, 'dxf.download')}
      canPlanCuts={hasPermission(actor, 'cut_batches.view')}
      isDevMode={process.env.NODE_ENV !== 'production'}
    />
  );
}
