'use client';

import { Plus, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import {
  createAdminRole,
  fetchAdminRbacState,
  toggleAdminRolePermission,
  updateAdminUserRole,
} from '../services/admin-api';
import type { RbacStatePayload } from '../types';

export function RbacPermissionsPanel() {
  const [state, setState] = useState<RbacStatePayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [newRoleCode, setNewRoleCode] = useState('');
  const [newRoleName, setNewRoleName] = useState('');
  const [isCreatingRole, setIsCreatingRole] = useState(false);

  const loadRbac = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await fetchAdminRbacState();
      setState(data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao carregar RBAC.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRbac();
  }, [loadRbac]);

  const hasRolePerm = (roleCode: string, permissionKey: string) => {
    if (roleCode === 'admin') return true;
    return (
      state?.rolePermissions.some(
        (rp) => rp.roleCode === roleCode && rp.permissionKey === permissionKey,
      ) ?? false
    );
  };

  const handleToggle = async (roleCode: string, permissionKey: string, enabled: boolean) => {
    try {
      await toggleAdminRolePermission({ roleCode, permissionKey, enabled });
      toast.success(
        enabled
          ? `Permissão "${permissionKey}" concedida para "${roleCode}".`
          : `Permissão "${permissionKey}" revogada de "${roleCode}".`,
      );
      await loadRbac();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao alterar permissão.');
    }
  };

  const handleCreateRole = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsCreatingRole(true);
    try {
      await createAdminRole({
        code: newRoleCode,
        name: newRoleName,
        description: '',
      });
      toast.success(`Papel "${newRoleName}" criado!`);
      setNewRoleCode('');
      setNewRoleName('');
      await loadRbac();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao criar papel.');
    } finally {
      setIsCreatingRole(false);
    }
  };

  const handleChangeUserRole = async (userId: string, roleCode: string) => {
    try {
      await updateAdminUserRole({ userId, roleCode });
      toast.success('Papel do usuário atualizado!');
      await loadRbac();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao atualizar usuário.');
    }
  };

  if (isLoading || !state) {
    return (
      <div className="space-y-4">
        <div className="h-32 animate-pulse rounded-2xl border border-border bg-surface" />
        <div className="h-64 animate-pulse rounded-2xl border border-border bg-surface" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink">
          Permissões & Controle de Acesso (RBAC)
        </h1>
        <p className="mt-1 text-sm text-muted">
          Bloqueio Padrão (Default Deny): apenas <strong>admin</strong> tem acesso total; todos os
          demais papéis recebem permissões dinamicamente abaixo.
        </p>
      </div>

      {/* Matriz Papel x Permissão */}
      <Card className="overflow-hidden">
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-extrabold text-ink">
            <ShieldCheck className="size-4 text-kraft" />
            Matriz Dinâmica de Permissões
          </div>
          <Badge variant="ok">Default Deny Ativo</Badge>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-bg text-[11px] font-extrabold uppercase tracking-wider text-muted">
              <tr>
                <th className="px-4 py-3">Permissão</th>
                {state.roles.map((role) => (
                  <th key={role.code} className="px-4 py-3 text-center">
                    <div>{role.name}</div>
                    <div className="text-[10px] font-medium lowercase text-muted">{role.code}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {state.permissions.map((perm) => (
                <tr key={perm.key} className="border-b border-border/60 even:bg-bg/50">
                  <td className="px-4 py-3">
                    <div className="font-bold text-ink">{perm.key}</div>
                    <div className="text-[11px] text-muted">{perm.description}</div>
                  </td>
                  {state.roles.map((role) => {
                    const checked = hasRolePerm(role.code, perm.key);
                    const isAdminRole = role.code === 'admin';
                    return (
                      <td key={`${role.code}-${perm.key}`} className="px-4 py-2 text-center">
                        <label className="inline-flex min-h-11 min-w-11 items-center justify-center cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={isAdminRole}
                            aria-label={`${perm.key} para ${role.code}`}
                            onChange={(e) =>
                              void handleToggle(role.code, perm.key, e.target.checked)
                            }
                            className="size-4 accent-ink disabled:opacity-50"
                          />
                        </label>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Criar novo papel + Gestão de Usuários */}
      <div className="grid gap-5 lg:grid-cols-[0.9fr_1.4fr]">
        <Card>
          <CardHeader>
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-muted">
              Criar Novo Papel
            </h2>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateRole} className="space-y-3">
              <Input
                label="Código (slug)"
                placeholder="ex: supervisor_corte"
                value={newRoleCode}
                onChange={(e) => setNewRoleCode(e.target.value)}
                required
              />
              <Input
                label="Nome de exibição"
                placeholder="ex: Supervisor de Corte"
                value={newRoleName}
                onChange={(e) => setNewRoleName(e.target.value)}
                required
              />
              <Button type="submit" variant="primary" isFullWidth isLoading={isCreatingRole}>
                <Plus className="size-4" />
                Criar Papel (Nasce Bloqueado)
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-muted">
              Usuários & Papéis Atribuídos
            </h2>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {state.users.map((u) => (
              <div
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-bg px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-extrabold text-ink">
                    {u.fullName || u.email}
                  </div>
                  <div className="truncate text-[11px] text-muted">{u.email}</div>
                </div>
                <div className="w-44">
                  <Select
                    aria-label={`Papel de ${u.email}`}
                    value={u.role}
                    onChange={(e) => void handleChangeUserRole(u.id, e.target.value)}
                    options={state.roles.map((r) => ({ value: r.code, label: r.name }))}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
RbacPermissionsPanel.displayName = 'RbacPermissionsPanel';
