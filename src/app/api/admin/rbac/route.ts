import { NextResponse } from 'next/server';
import { rbacCreateRoleSchema, rbacPatchSchema } from '@/features/admin/types';
import { assertPermission, ForbiddenError, resolveActorFromServer } from '@/lib/rbac/guard';
import type { PermissionKey } from '@/lib/rbac/permissions';
import { createSupabaseServiceRoleClient } from '@/lib/supabase/server';

export async function GET() {
  try {
    const actor = await resolveActorFromServer();
    assertPermission(actor, 'rbac.manage');

    const adminClient = createSupabaseServiceRoleClient();
    const [rolesRes, permsRes, rpRes, usersRes] = await Promise.all([
      adminClient
        .from('roles')
        .select('code, name, description, is_system')
        .order('is_system', { ascending: false })
        .order('code', { ascending: true }),
      adminClient
        .from('permissions')
        .select('key, module, description')
        .order('module', { ascending: true })
        .order('key', { ascending: true }),
      adminClient.from('role_permissions').select('role_code, permission_key'),
      adminClient
        .from('profiles')
        .select('id, email, full_name, role')
        .order('created_at', { ascending: true })
        .range(0, 99),
    ]);

    return NextResponse.json({
      roles: (rolesRes.data ?? []).map((r) => ({
        code: r.code,
        name: r.name,
        description: r.description,
        isSystem: r.is_system,
      })),
      permissions: (permsRes.data ?? []).map((p) => ({
        key: p.key as PermissionKey,
        module: p.module,
        description: p.description,
      })),
      rolePermissions: (rpRes.data ?? []).map((rp) => ({
        roleCode: rp.role_code,
        permissionKey: rp.permission_key as PermissionKey,
      })),
      users: (usersRes.data ?? []).map((u) => ({
        id: u.id,
        email: u.email,
        fullName: u.full_name,
        role: u.role,
      })),
    });
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : 'Erro ao carregar RBAC.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(request: Request) {
  try {
    const actor = await resolveActorFromServer();
    assertPermission(actor, 'rbac.manage');

    const body = await request.json();
    const parsed = rbacCreateRoleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Dados inválidos.' },
        { status: 400 },
      );
    }

    const adminClient = createSupabaseServiceRoleClient();
    const { error } = await adminClient.from('roles').insert({
      code: parsed.data.code,
      name: parsed.data.name,
      description: parsed.data.description,
      is_system: false,
    });

    if (error) {
      throw new Error(error.message);
    }

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : 'Erro ao criar papel.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await resolveActorFromServer();
    assertPermission(actor, 'rbac.manage');

    const body = await request.json();
    const parsed = rbacPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Payload RBAC inválido.' }, { status: 400 });
    }

    const adminClient = createSupabaseServiceRoleClient();

    if (parsed.data.action === 'toggle_permission') {
      if (parsed.data.roleCode === 'admin') {
        return NextResponse.json(
          { error: 'O papel supremo admin possui acesso total imutável.' },
          { status: 400 },
        );
      }

      if (parsed.data.enabled) {
        const { error } = await adminClient.from('role_permissions').upsert(
          {
            role_code: parsed.data.roleCode,
            permission_key: parsed.data.permissionKey,
            granted_by: actor!.id,
          },
          { onConflict: 'role_code,permission_key' },
        );
        if (error) throw new Error(error.message);
      } else {
        const { error } = await adminClient
          .from('role_permissions')
          .delete()
          .eq('role_code', parsed.data.roleCode)
          .eq('permission_key', parsed.data.permissionKey);
        if (error) throw new Error(error.message);
      }

      return NextResponse.json({ ok: true });
    }

    // update_user_role: proteger contra remoção do último admin ativo
    const { data: targetUser } = await adminClient
      .from('profiles')
      .select('id, role')
      .eq('id', parsed.data.userId)
      .maybeSingle();

    if (!targetUser) {
      return NextResponse.json({ error: 'Usuário não encontrado.' }, { status: 404 });
    }

    if (targetUser.role === 'admin' && parsed.data.roleCode !== 'admin') {
      const { count } = await adminClient
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'admin');

      if ((count ?? 0) <= 1) {
        return NextResponse.json(
          { error: 'Não é permitido remover o último administrador ativo do sistema.' },
          { status: 400 },
        );
      }
    }

    const { error } = await adminClient
      .from('profiles')
      .update({ role: parsed.data.roleCode })
      .eq('id', parsed.data.userId);

    if (error) {
      throw new Error(error.message);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : 'Erro ao atualizar permissões.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
