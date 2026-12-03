import { type NextRequest, NextResponse } from 'next/server';
import {
  type AdminOrderRecord,
  createTestOrderSchema,
  orderStatusSchema,
} from '@/features/admin/types';
import { assertPermission, ForbiddenError, resolveActorFromServer } from '@/lib/rbac/guard';
import { createSupabaseServiceRoleClient } from '@/lib/supabase/server';

const PAGE_SIZE = 15;

/**
 * Listagem paginada da fila de produção (`/admin`, permissão `orders.view`).
 */
export async function GET(request: NextRequest) {
  try {
    const actor = await resolveActorFromServer();
    assertPermission(actor, 'orders.view');

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1);
    const rawStatus = searchParams.get('status') ?? 'all';
    const statusFilter = rawStatus !== 'all' ? orderStatusSchema.safeParse(rawStatus) : null;

    const from = (page - 1) * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;

    const adminClient = createSupabaseServiceRoleClient();
    let query = adminClient
      .from('orders')
      .select(
        'id, user_id, status, total, payment_method, shipping_service, shipping_address_json, tracking_code, created_at',
        { count: 'exact' },
      )
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .range(from, to);

    if (statusFilter?.success) {
      query = query.eq('status', statusFilter.data);
    }

    const { data: ordersData, count, error } = await query;
    if (error) {
      throw new Error(error.message);
    }

    const rows = ordersData ?? [];
    if (rows.length === 0) {
      return NextResponse.json({
        orders: [],
        totalCount: count ?? 0,
        page,
        pageSize: PAGE_SIZE,
      });
    }

    const orderIds = rows.map((o) => o.id);
    const userIds = Array.from(new Set(rows.map((o) => o.user_id)));

    const [{ data: itemsData }, { data: profilesData }] = await Promise.all([
      adminClient
        .from('order_items')
        .select(
          'id, order_id, model_slug, material_code, width_mm, depth_mm, height_mm, lid_style, qty, unit_price, dxf_storage_path, dxf_error, customization_json',
        )
        .in('order_id', orderIds),
      adminClient.from('profiles').select('id, email, full_name').in('id', userIds),
    ]);

    const profileMap = new Map(
      (profilesData ?? []).map((p) => [p.id, { email: p.email, fullName: p.full_name }]),
    );

    const itemsByOrder = new Map<number, AdminOrderRecord['items']>();
    for (const item of itemsData ?? []) {
      let summary = 'Sem personalização';
      const cust = item.customization_json as {
        version?: number;
        layers?: { kind?: string; face?: string; text?: string }[];
      } | null;
      if (cust?.version === 2 && Array.isArray(cust.layers) && cust.layers.length > 0) {
        summary = cust.layers
          .map((l) =>
            l.kind === 'text'
              ? `${l.face ?? 'top'}: "${(l.text ?? '').replace(/\s+/g, ' ').slice(0, 24)}"`
              : `${l.face ?? 'top'}: Logo vetorial`,
          )
          .join(' • ');
      }

      const list = itemsByOrder.get(item.order_id) ?? [];
      list.push({
        id: item.id,
        modelSlug: item.model_slug,
        materialCode: item.material_code,
        widthMm: item.width_mm,
        depthMm: item.depth_mm,
        heightMm: item.height_mm,
        lidStyle: item.lid_style,
        qty: item.qty,
        unitPriceBrl: Number(item.unit_price),
        dxfStoragePath: item.dxf_storage_path,
        dxfError: item.dxf_error,
        customizationSummary: summary,
      });
      itemsByOrder.set(item.order_id, list);
    }

    const orders: AdminOrderRecord[] = rows.map((o) => {
      const prof = profileMap.get(o.user_id);
      return {
        id: o.id,
        userId: o.user_id,
        customerEmail: prof?.email ?? 'cliente@desconhecido',
        customerName: prof?.fullName || prof?.email || 'Cliente',
        status: o.status as AdminOrderRecord['status'],
        totalBrl: Number(o.total),
        paymentMethod: o.payment_method,
        shippingService: o.shipping_service,
        shippingAddress: (o.shipping_address_json as AdminOrderRecord['shippingAddress']) ?? null,
        trackingCode: o.tracking_code,
        createdAt: o.created_at,
        items: itemsByOrder.get(o.id) ?? [],
      };
    });

    return NextResponse.json({
      orders,
      totalCount: count ?? orders.length,
      page,
      pageSize: PAGE_SIZE,
    });
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : 'Erro ao listar pedidos.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

/**
 * Cria um pedido de teste local na fila (apenas ambiente não-produção, exige `orders.update_status`).
 */
export async function POST(request: NextRequest) {
  try {
    if (process.env.NODE_ENV === 'production') {
      return NextResponse.json(
        { error: 'Criação manual de pedido de teste desabilitada em produção.' },
        { status: 403 },
      );
    }

    const actor = await resolveActorFromServer();
    assertPermission(actor, 'orders.update_status');

    const body = await request.json().catch(() => ({}));
    const parsed = createTestOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Payload inválido para pedido teste.' }, { status: 400 });
    }

    const adminClient = createSupabaseServiceRoleClient();
    const { data: order, error: orderError } = await adminClient
      .from('orders')
      .insert({
        user_id: actor!.id,
        status: 'paid',
        subtotal: 125.0,
        shipping_cost: 22.0,
        discount: 0,
        total: 147.0,
        payment_method: 'pix',
        shipping_service: 'Teste Oficina Local',
        terms_accepted_at: new Date().toISOString(),
      })
      .select('id')
      .single();

    if (orderError || !order) {
      throw new Error(orderError?.message ?? 'Erro ao inserir pedido de teste.');
    }

    const { error: itemError } = await adminClient.from('order_items').insert({
      order_id: order.id,
      model_slug: parsed.data.modelSlug,
      material_code: parsed.data.materialCode,
      width_mm: parsed.data.widthMm,
      depth_mm: parsed.data.depthMm,
      height_mm: parsed.data.heightMm,
      lid_style: parsed.data.lidStyle,
      qty: parsed.data.qty,
      unit_price: 5.0,
      customization_json: {
        version: 2,
        layers: [
          {
            kind: 'text',
            face: 'top',
            text: `PEDIDO #${order.id}\nTeste Laser`,
            fontId: 'montserrat',
            style: 'fill',
            sizePercent: 85,
            posXPercent: 50,
            posYPercent: 50,
            rotationDeg: 0,
          },
        ],
      },
    });

    if (itemError) {
      throw new Error(itemError.message);
    }

    return NextResponse.json({ orderId: order.id }, { status: 201 });
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : 'Erro ao criar pedido de teste.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
