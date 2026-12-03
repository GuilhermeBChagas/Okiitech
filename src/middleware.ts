import { createServerClient } from '@supabase/ssr';
import { type NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { hasPermission, normalizePermissionKeys } from '@/lib/rbac/permissions';
import { getPublicSupabaseEnv, isSupabaseConfigured } from '@/lib/supabase/env';
import type { Database } from '@/types/database.types';

const middlewareActorSchema = z.object({
  id: z.string().uuid(),
  role: z.string().min(1),
  permissions: z.array(z.string()).default([]),
});

function buildForbiddenResponse(): NextResponse {
  return new NextResponse(
    `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>403 — Acesso Negado</title></head><body style="font-family:system-ui,sans-serif;background:#FAF8F5;color:#1C1917;display:grid;place-items:center;min-height:100dvh;margin:0;padding:24px"><main style="max-width:460px;background:#fff;border:1px solid #E7E2DA;border-radius:16px;padding:24px;text-align:center"><h1 style="margin:0 0 8px;font-size:20px">403 — Acesso Negado</h1><p style="margin:0 0 16px;color:#6B6560;font-size:14px">Sua conta não possui permissão para acessar o painel administrativo da oficina.</p><a href="/" style="display:inline-block;padding:10px 18px;border-radius:10px;background:#1C1917;color:#fff;text-decoration:none;font-weight:700;font-size:14px">Voltar à loja</a></main></body></html>`,
    {
      status: 403,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    },
  );
}

/**
 * Middleware Edge-safe:
 * 1. Faz refresh da sessão Supabase Auth (`@supabase/ssr`).
 * 2. Bloqueia `/admin/*` por padrão (Default Deny): redireciona deslogados para `/entrar`
 *    e retorna HTTP 403 se o usuário não possuir `admin.access`.
 * 3. Protege `/meus-pedidos` exigindo sessão autenticada.
 */
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isAdminPath = pathname.startsWith('/admin');
  const isOrdersPath = pathname.startsWith('/meus-pedidos');
  const isCheckoutPath = pathname.startsWith('/checkout');

  if (!isSupabaseConfigured()) {
    if (isAdminPath) {
      return buildForbiddenResponse();
    }
    if (isOrdersPath || isCheckoutPath) {
      const loginUrl = new URL('/entrar', request.url);
      loginUrl.searchParams.set('next', pathname);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });
  const { url, anonKey } = getPublicSupabaseEnv();

  const supabase = createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if ((isAdminPath || isOrdersPath || isCheckoutPath) && !user) {
    const loginUrl = new URL('/entrar', request.url);
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isAdminPath && user) {
    const { data, error } = await supabase.rpc('get_my_actor');
    const parsed = !error && data ? middlewareActorSchema.safeParse(data) : null;
    const actor = parsed?.success
      ? {
          id: parsed.data.id,
          role: parsed.data.role,
          permissions: normalizePermissionKeys(parsed.data.permissions),
        }
      : null;

    if (!hasPermission(actor, 'admin.access')) {
      return buildForbiddenResponse();
    }
  }

  return response;
}

export const config = {
  matcher: [
    '/admin/:path*',
    '/meus-pedidos/:path*',
    '/checkout/:path*',
    '/entrar',
    '/estudio/:path*',
  ],
};
