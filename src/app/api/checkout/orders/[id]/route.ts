import { NextResponse } from 'next/server';
import { z } from 'zod';
import type { OrderPaymentView } from '@/features/checkout/types';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const paramsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

/**
 * Consulta segura de status/pagamento do pedido apenas para o dono autenticado.
 * Nunca expõe `dxf_storage_path` nem `dxf_error`.
 */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json({ error: 'Supabase não configurado.' }, { status: 503 });
    }

    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    }

    const rawParams = await context.params;
    const parsed = paramsSchema.safeParse(rawParams);
    if (!parsed.success) {
      return NextResponse.json({ error: 'ID inválido.' }, { status: 400 });
    }

    const { data: order, error } = await supabase
      .from('orders')
      .select(
        'id, status, subtotal, shipping_cost, discount, total, payment_method, payment_provider, shipping_service, payment_payload_json, created_at, paid_at',
      )
      .eq('id', parsed.data.id)
      .eq('user_id', user.id)
      .is('deleted_at', null)
      .maybeSingle();

    if (error || !order) {
      return NextResponse.json({ error: 'Pedido não encontrado.' }, { status: 404 });
    }

    const { count } = await supabase
      .from('order_items')
      .select('id', { count: 'exact', head: true })
      .eq('order_id', order.id);

    const payload = (order.payment_payload_json ?? {}) as {
      pixCopyPaste?: string | null;
      checkoutUrl?: string | null;
      expiresAt?: string | null;
    };

    const view: OrderPaymentView = {
      id: order.id,
      status: order.status as OrderPaymentView['status'],
      subtotalBrl: Number(order.subtotal),
      shippingCostBrl: Number(order.shipping_cost),
      discountBrl: Number(order.discount),
      totalBrl: Number(order.total),
      paymentMethod:
        order.payment_method === 'pix' || order.payment_method === 'credit_card'
          ? order.payment_method
          : null,
      paymentProvider: order.payment_provider,
      shippingService: order.shipping_service,
      pixCopyPaste: payload.pixCopyPaste ?? null,
      checkoutUrl: payload.checkoutUrl ?? null,
      expiresAt: payload.expiresAt ?? null,
      createdAt: order.created_at,
      paidAt: order.paid_at,
      itemsCount: count ?? 0,
    };

    return NextResponse.json(view, {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao consultar pedido.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
