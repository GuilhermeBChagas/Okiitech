import { notFound, redirect } from 'next/navigation';
import { OrderPaymentClient } from '@/features/checkout/components/order-payment-client';
import type { OrderPaymentView } from '@/features/checkout/types';
import { getActivePaymentProviderName } from '@/lib/payments';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function OrderPaymentPage({ params }: { params: Promise<{ id: string }> }) {
  if (!isSupabaseConfigured()) {
    redirect('/entrar');
  }

  const { id } = await params;
  const orderId = Number.parseInt(id, 10);
  if (!Number.isFinite(orderId) || orderId <= 0) {
    notFound();
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/entrar?next=/checkout/pedido/${orderId}`);
  }

  const { data: order } = await supabase
    .from('orders')
    .select(
      'id, status, subtotal, shipping_cost, discount, total, payment_method, payment_provider, shipping_service, payment_payload_json, created_at, paid_at',
    )
    .eq('id', orderId)
    .eq('user_id', user.id)
    .is('deleted_at', null)
    .maybeSingle();

  if (!order) {
    notFound();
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

  const initialOrder: OrderPaymentView = {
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

  const isSimulatorAllowed =
    process.env.NODE_ENV !== 'production' && getActivePaymentProviderName() === 'simulator';

  return (
    <main className="mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-10">
      <OrderPaymentClient initialOrder={initialOrder} isSimulatorAllowed={isSimulatorAllowed} />
    </main>
  );
}
