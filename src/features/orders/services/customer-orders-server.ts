import { isSupabaseConfigured } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { CustomerOrderSummary, OrderStatus } from '../types';

const PAGE_SIZE = 10;

export async function getCustomerOrdersPage(
  userId: string,
  page = 1,
): Promise<{
  orders: CustomerOrderSummary[];
  totalCount: number;
  page: number;
  pageSize: number;
}> {
  if (!isSupabaseConfigured()) {
    return { orders: [], totalCount: 0, page: 1, pageSize: PAGE_SIZE };
  }

  const safePage = Math.max(1, page);
  const from = (safePage - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const supabase = await createSupabaseServerClient();
  const {
    data: ordersData,
    count,
    error,
  } = await supabase
    .from('orders')
    .select(
      'id, status, subtotal, shipping_cost, discount, total, payment_method, shipping_service, tracking_code, created_at',
      { count: 'exact' },
    )
    .eq('user_id', userId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .range(from, to);

  if (error || !ordersData || ordersData.length === 0) {
    return { orders: [], totalCount: count ?? 0, page: safePage, pageSize: PAGE_SIZE };
  }

  const orderIds = ordersData.map((o) => o.id);
  const { data: itemsData } = await supabase
    .from('order_items')
    .select(
      'id, order_id, model_slug, material_code, width_mm, depth_mm, height_mm, qty, unit_price',
    )
    .in('order_id', orderIds);

  const itemsByOrder = new Map<number, CustomerOrderSummary['items']>();
  for (const item of itemsData ?? []) {
    const list = itemsByOrder.get(item.order_id) ?? [];
    list.push({
      id: item.id,
      modelSlug: item.model_slug,
      materialCode: item.material_code,
      widthCm: Number((item.width_mm / 10).toFixed(1)),
      depthCm: Number((item.depth_mm / 10).toFixed(1)),
      heightCm: Number((item.height_mm / 10).toFixed(1)),
      qty: item.qty,
      unitPriceBrl: Number(item.unit_price),
    });
    itemsByOrder.set(item.order_id, list);
  }

  const orders: CustomerOrderSummary[] = ordersData.map((o) => ({
    id: o.id,
    status: o.status as OrderStatus,
    subtotalBrl: Number(o.subtotal),
    shippingCostBrl: Number(o.shipping_cost),
    discountBrl: Number(o.discount),
    totalBrl: Number(o.total),
    paymentMethod: o.payment_method,
    shippingService: o.shipping_service,
    trackingCode: o.tracking_code,
    createdAt: o.created_at,
    items: itemsByOrder.get(o.id) ?? [],
  }));

  return {
    orders,
    totalCount: count ?? orders.length,
    page: safePage,
    pageSize: PAGE_SIZE,
  };
}
