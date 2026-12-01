import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ADMIN_DEV_COOKIE_NAME, isSecretMatch } from '@/lib/rbac/guard';

const loginSchema = z.object({
  secret: z.string().min(1, 'Informe a chave administrativa local.'),
});

/**
 * Autenticação local da Fase 1 para a bancada `/admin/cad-lab`.
 * Substituída pelo Supabase Auth + RLS na Fase 3.
 */
export async function POST(request: Request) {
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json({ error: 'Acesso administrativo indisponível.' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'JSON inválido.' }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Parâmetros inválidos.', details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const expected = process.env.ADMIN_DEV_SECRET;
  if (!isSecretMatch(parsed.data.secret, expected)) {
    return NextResponse.json({ error: 'Chave administrativa inválida.' }, { status: 403 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_DEV_COOKIE_NAME, parsed.data.secret, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 8,
  });
  return response;
}

/**
 * Encerra a sessão administrativa local.
 */
export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(ADMIN_DEV_COOKIE_NAME);
  return response;
}
