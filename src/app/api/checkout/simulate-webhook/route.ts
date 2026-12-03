import { NextResponse } from 'next/server';
import { z } from 'zod';
import { processPaymentWebhookEvent } from '@/features/checkout/services/payment-webhook-service';
import { getActivePaymentProviderName } from '@/lib/payments';
import { getWebhookSecret, signWebhookPayload, verifyWebhookSignature } from '@/lib/payments/hmac';
import { hasPermission, resolveActorFromServer } from '@/lib/rbac/guard';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const simulateSchema = z.object({
  orderId: z.number().int().positive(),
  status: z.enum(['approved', 'rejected']),
});

/**
 * Simula o disparo do webhook HMAC de pagamento em ambiente sandbox/local.
 * Bloqueado estritamente em produção ou quando gateway real estiver ativo.
 */
export async function POST(request: Request) {
  try {
    if (process.env.NODE_ENV === 'production' || getActivePaymentProviderName() !== 'simulator') {
      return NextResponse.json(
        { error: 'Simulador de pagamento desabilitado neste ambiente.' },
        { status: 403 },
      );
    }

    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = simulateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Dados inválidos.' }, { status: 400 });
    }

    const { data: order } = await supabase
      .from('orders')
      .select('id, user_id')
      .eq('id', parsed.data.orderId)
      .is('deleted_at', null)
      .maybeSingle();

    if (!order) {
      const actor = await resolveActorFromServer();
      if (!hasPermission(actor, 'orders.update_status')) {
        return NextResponse.json({ error: 'Pedido não encontrado.' }, { status: 404 });
      }
    } else if (order.user_id !== user.id) {
      const actor = await resolveActorFromServer();
      if (!hasPermission(actor, 'orders.update_status')) {
        return NextResponse.json({ error: 'Acesso negado a este pedido.' }, { status: 403 });
      }
    }

    // Gera e valida assinatura HMAC exatamente como no webhook real
    const rawEvent = JSON.stringify({
      orderId: parsed.data.orderId,
      status: parsed.data.status,
      provider: 'simulator',
    });
    const secret = getWebhookSecret();
    const sig = signWebhookPayload(rawEvent, secret);
    if (!verifyWebhookSignature(rawEvent, sig, secret)) {
      return NextResponse.json({ error: 'Falha na validação HMAC.' }, { status: 401 });
    }

    const result = await processPaymentWebhookEvent({
      orderId: parsed.data.orderId,
      status: parsed.data.status,
      provider: 'simulator',
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao simular pagamento.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
