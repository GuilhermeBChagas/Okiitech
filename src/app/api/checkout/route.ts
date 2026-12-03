import { type NextRequest, NextResponse } from 'next/server';
import { createCheckoutOrderServer } from '@/features/checkout/services/checkout-server';
import { checkoutRequestSchema } from '@/features/checkout/types';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

/**
 * Criação de pedido com recálculo 100% no servidor + checkbox legal obrigatório.
 */
export async function POST(request: NextRequest) {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json({ error: 'Banco de dados não configurado.' }, { status: 503 });
    }

    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Faça login para finalizar o pedido.' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = checkoutRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Dados de checkout inválidos.' },
        { status: 400 },
      );
    }

    const { origin } = new URL(request.url);
    const fullName =
      typeof user.user_metadata?.full_name === 'string' && user.user_metadata.full_name.trim()
        ? user.user_metadata.full_name
        : (user.email ?? 'Cliente CaixaLab');

    const result = await createCheckoutOrderServer({
      userId: user.id,
      userEmail: user.email ?? '',
      userName: fullName,
      originUrl: origin,
      input: parsed.data,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao criar pedido.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
