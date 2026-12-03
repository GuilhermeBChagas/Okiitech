import { NextResponse } from 'next/server';
import { z } from 'zod';
import { orderStatusUpdateSchema } from '@/features/admin/types';
import { assertPermission, ForbiddenError, resolveActorFromServer } from '@/lib/rbac/guard';
import { createSupabaseServiceRoleClient } from '@/lib/supabase/server';

const paramsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await resolveActorFromServer();
    assertPermission(actor, 'orders.update_status');

    const rawParams = await context.params;
    const parsedParams = paramsSchema.safeParse(rawParams);
    if (!parsedParams.success) {
      return NextResponse.json({ error: 'ID do pedido inválido.' }, { status: 400 });
    }

    const body = await request.json();
    const parsedBody = orderStatusUpdateSchema.safeParse(body);
    if (!parsedBody.success) {
      return NextResponse.json({ error: 'Dados de atualização inválidos.' }, { status: 400 });
    }

    const adminClient = createSupabaseServiceRoleClient();
    const { error } = await adminClient
      .from('orders')
      .update({
        status: parsedBody.data.status,
        tracking_code: parsedBody.data.trackingCode || null,
      })
      .eq('id', parsedParams.data.id)
      .is('deleted_at', null);

    if (error) {
      throw new Error(error.message);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : 'Erro ao atualizar pedido.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
