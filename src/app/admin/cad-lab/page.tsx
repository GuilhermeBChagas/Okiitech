import { cookies } from 'next/headers';
import { CadLabWorkbench } from '@/features/cad-lab/components/cad-lab-workbench';
import {
  ADMIN_DEV_COOKIE_NAME,
  hasPermission,
  resolveDevAdminActorFromToken,
} from '@/lib/rbac/guard';

export const dynamic = 'force-dynamic';

export default async function AdminCadLabPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_DEV_COOKIE_NAME)?.value;
  const actor = resolveDevAdminActorFromToken(token);
  const isAuthorized = hasPermission(actor, 'cad.lab');

  return <CadLabWorkbench initialAuthorized={isAuthorized} />;
}
