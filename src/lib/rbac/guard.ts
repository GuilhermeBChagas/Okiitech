import { z } from 'zod';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import {
  type ActorContext,
  assertPermission,
  ForbiddenError,
  hasPermission,
  normalizePermissionKeys,
} from './permissions';

export { assertPermission, ForbiddenError, hasPermission };

const actorRpcSchema = z.object({
  id: z.string().uuid(),
  email: z.string().optional(),
  fullName: z.string().optional(),
  role: z.string().min(1),
  permissions: z.array(z.string()).default([]),
});

/**
 * Resolve o ator autenticado no servidor via sessão Supabase + RPC `get_my_actor()`.
 * Retorna `null` quando não há sessão ou configuração (Default Deny).
 */
export async function resolveActorFromServer(): Promise<ActorContext | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return null;
    }

    const { data, error } = await supabase.rpc('get_my_actor');
    if (error || !data) {
      return null;
    }

    const parsed = actorRpcSchema.safeParse(data);
    if (!parsed.success) {
      return null;
    }

    return {
      id: parsed.data.id,
      email: parsed.data.email ?? user.email,
      fullName: parsed.data.fullName,
      role: parsed.data.role,
      permissions: normalizePermissionKeys(parsed.data.permissions),
    };
  } catch {
    return null;
  }
}
