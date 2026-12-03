import { type NextRequest, NextResponse } from 'next/server';
import { sanitizeNextPath } from '@/features/auth/services/auth-service';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

/**
 * Callback PKCE do Supabase Auth (OAuth / Magic Link / Confirmação de e-mail).
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const nextPath = sanitizeNextPath(searchParams.get('next'), '/meus-pedidos');

  if (code && isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return NextResponse.redirect(`${origin}${nextPath}`);
      }
    } catch {
      // Redireciona para /entrar com fallback seguro
    }
  }

  return NextResponse.redirect(`${origin}/entrar?next=${encodeURIComponent(nextPath)}`);
}
