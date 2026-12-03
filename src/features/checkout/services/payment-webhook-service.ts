import { ensureOrderItemDxfUploaded } from '@/features/admin/services/order-dxf-service';
import type { WebhookEventPayload } from '@/lib/payments/types';
import { createSupabaseServiceRoleClient } from '@/lib/supabase/server';

/**
 * Processa evento de pagamento de forma idempotente:
 * Quando `approved`:
 * 1. Atualiza o pedido para `paid` e grava `paid_at`.
 * 2. Gera e salva automaticamente o `.DXF` R12 de cada item no bucket privado `dxf-files`.
 */
export async function processPaymentWebhookEvent(event: WebhookEventPayload): Promise<{
  ok: true;
  idempotent: boolean;
  orderId: number;
  dxfGeneratedCount: number;
  dxfErrors: string[];
}> {
  const adminClient = createSupabaseServiceRoleClient();

  let orderQuery = adminClient.from('orders').select('id, status').is('deleted_at', null);

  if (event.externalId) {
    orderQuery = orderQuery.eq('payment_external_id', event.externalId);
  } else if (event.orderId) {
    orderQuery = orderQuery.eq('id', event.orderId);
  } else {
    throw new Error('Evento de webhook sem orderId nem externalId.');
  }

  const { data: order, error: findError } = await orderQuery.maybeSingle();
  if (findError || !order) {
    throw new Error('Pedido não encontrado para o evento de pagamento.');
  }

  if (event.status === 'rejected' || event.status === 'canceled') {
    if (order.status === 'pending') {
      await adminClient.from('orders').update({ status: 'canceled' }).eq('id', order.id);
    }
    return {
      ok: true,
      idempotent: order.status !== 'pending',
      orderId: order.id,
      dxfGeneratedCount: 0,
      dxfErrors: [],
    };
  }

  const alreadyPaid = ['paid', 'cutting', 'shipped'].includes(order.status);
  if (!alreadyPaid) {
    const { error: updateErr } = await adminClient
      .from('orders')
      .update({
        status: 'paid',
        paid_at: new Date().toISOString(),
      })
      .eq('id', order.id);

    if (updateErr) {
      throw new Error(`Falha ao confirmar pagamento do pedido #${order.id}: ${updateErr.message}`);
    }
  }

  const { data: items } = await adminClient
    .from('order_items')
    .select('id, dxf_storage_path')
    .eq('order_id', order.id);

  let dxfGeneratedCount = 0;
  const dxfErrors: string[] = [];

  for (const item of items ?? []) {
    if (item.dxf_storage_path) {
      dxfGeneratedCount += 1;
      continue;
    }

    try {
      await ensureOrderItemDxfUploaded(item.id);
      dxfGeneratedCount += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido ao gerar .DXF.';
      dxfErrors.push(msg);
      await adminClient.from('order_items').update({ dxf_error: msg }).eq('id', item.id);
    }
  }

  return {
    ok: true,
    idempotent: alreadyPaid,
    orderId: order.id,
    dxfGeneratedCount,
    dxfErrors,
  };
}
