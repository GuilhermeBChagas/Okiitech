import { createBrowserClient } from '@supabase/ssr';
import type { Database } from '@/types/database.types';
import { getPublicSupabaseEnv } from './env';

/**
 * Cliente Supabase para componentes Client (`'use client'`).
 * Usa exclusivamente a `anonKey` pública respeitando todas as políticas RLS.
 */
export function createSupabaseBrowserClient() {
  const { url, anonKey } = getPublicSupabaseEnv();
  return createBrowserClient<Database>(url, anonKey);
}
