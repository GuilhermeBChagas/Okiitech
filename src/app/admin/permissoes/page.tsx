import { EmptyState } from '@/components/ui/empty-state';
import { RbacPermissionsPanel } from '@/features/admin/components/rbac-permissions-panel';
import { hasPermission, resolveActorFromServer } from '@/lib/rbac/guard';

export const dynamic = 'force-dynamic';

export default async function AdminPermissionsPage() {
  const actor = await resolveActorFromServer();
  if (!hasPermission(actor, 'rbac.manage')) {
    return (
      <EmptyState
        title="403 — Acesso Restrito"
        description="Apenas usuários com permissão rbac.manage podem alterar papéis e acessos."
      />
    );
  }

  return <RbacPermissionsPanel />;
}
