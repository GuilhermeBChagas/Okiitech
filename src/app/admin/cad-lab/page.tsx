import { EmptyState } from '@/components/ui/empty-state';
import { CadLabWorkbench } from '@/features/cad-lab/components/cad-lab-workbench';
import { hasPermission, resolveActorFromServer } from '@/lib/rbac/guard';

export const dynamic = 'force-dynamic';

export default async function AdminCadLabPage() {
  const actor = await resolveActorFromServer();
  if (!hasPermission(actor, 'cad.lab')) {
    return (
      <EmptyState
        title="403 — Acesso Restrito"
        description="Você não possui a permissão cad.lab para usar a bancada técnica."
      />
    );
  }

  return <CadLabWorkbench />;
}
