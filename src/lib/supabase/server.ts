import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import type { Database } from '@/types/database.types';
import { getPublicSupabaseEnv, getServiceRoleKey } from './env';

/**
 * Cliente Supabase para Server Components, Route Handlers e Server Actions.
 * Propaga cookies de sessão do usuário autenticado (Next.js 15 async cookies).
 */
export async function createSupabaseServerClient() {
  const { url, anonKey } = getPublicSupabaseEnv();
  const cookieStore = await cookies();

  return createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components não podem gravar cookies; middleware cuida do refresh.
        }
      },
    },
  });
}

/**
 * Cliente administrativo com `service_role` (ignora RLS).
 * Uso restrito a operações privilegiadas no servidor (ex: Storage privado de `.DXF`, RBAC admin).
 */
export function createSupabaseServiceRoleClient() {
  const { url } = getPublicSupabaseEnv();
  const serviceRoleKey = getServiceRoleKey();
  return createClient<Database>(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
