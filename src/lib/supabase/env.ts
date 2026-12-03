import { z } from 'zod';

const publicEnvSchema = z.object({
  url: z.string().url(),
  anonKey: z.string().min(20),
  googleEnabled: z.boolean(),
});

/**
 * Verifica se as variáveis públicas mínimas do Supabase estão configuradas.
 * Permite fallback seguro quando o servidor sobe sem `.env.local` preenchido.
 */
export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return false;
  return publicEnvSchema.safeParse({
    url,
    anonKey,
    googleEnabled: process.env.NEXT_PUBLIC_SUPABASE_GOOGLE_ENABLED === 'true',
  }).success;
}

/**
 * Retorna variáveis públicas validadas do Supabase (seguro para client e server).
 */
export function getPublicSupabaseEnv(): {
  url: string;
  anonKey: string;
  googleEnabled: boolean;
} {
  return publicEnvSchema.parse({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL?.trim(),
    anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim(),
    googleEnabled: process.env.NEXT_PUBLIC_SUPABASE_GOOGLE_ENABLED === 'true',
  });
}

/**
 * Lê a `SUPABASE_SERVICE_ROLE_KEY` estritamente no servidor.
 * Nunca usar prefixo `NEXT_PUBLIC_` nem importar no navegador.
 */
export function getServiceRoleKey(): string {
  if (typeof window !== 'undefined') {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY não pode ser acessada no navegador.');
  }
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!key || key.length < 20) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY não configurada no servidor.');
  }
  return key;
}
