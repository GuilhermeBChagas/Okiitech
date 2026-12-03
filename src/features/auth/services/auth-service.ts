import { createSupabaseBrowserClient } from '@/lib/supabase/client';

/**
 * Garante redirecionamento apenas para caminhos internos seguros.
 */
export function sanitizeNextPath(rawNext: string | null | undefined, fallback = '/'): string {
  if (!rawNext?.startsWith('/') || rawNext.startsWith('//')) {
    return fallback;
  }
  return rawNext;
}

export async function signInWithEmailPassword(email: string, password: string) {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    throw new Error(error.message);
  }
  return data.user;
}

export async function signUpWithEmailPassword(params: {
  fullName: string;
  email: string;
  password: string;
}) {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase.auth.signUp({
    email: params.email,
    password: params.password,
    options: {
      data: {
        full_name: params.fullName,
      },
    },
  });
  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export async function signInWithGoogleOAuth(nextPath: string) {
  const supabase = createSupabaseBrowserClient();
  const safeNext = sanitizeNextPath(nextPath, '/meus-pedidos');
  const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;

  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo },
  });
  if (error) {
    throw new Error(error.message);
  }
}

export async function signOutCurrentUser() {
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw new Error(error.message);
  }
}
