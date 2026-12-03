import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { systemSettingsUpdateSchema } from '@/features/admin/types';
import { assertPermission, ForbiddenError, resolveActorFromServer } from '@/lib/rbac/guard';
import { createSupabaseServiceRoleClient } from '@/lib/supabase/server';

export async function PATCH(request: Request) {
  try {
    const actor = await resolveActorFromServer();
    assertPermission(actor, 'settings.manage');

    const body = await request.json();
    const parsed = systemSettingsUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Parâmetros inválidos.', details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const adminClient = createSupabaseServiceRoleClient();
    const entries = Object.entries(parsed.data).map(([key, value]) => ({
      key,
      value_json: value,
      updated_by: actor!.id,
    }));

    const { error } = await adminClient.from('system_settings').upsert(entries, {
      onConflict: 'key',
    });

    if (error) {
      throw new Error(error.message);
    }

    revalidatePath('/');
    revalidatePath('/estudio/[modelo]', 'page');
    revalidatePath('/admin/configuracoes');

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : 'Erro ao salvar configurações.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
