import Link from 'next/link';
import type { ReactNode } from 'react';
import { AdminShell } from '@/features/admin/components/admin-shell';
import { hasPermission, resolveActorFromServer } from '@/lib/rbac/guard';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: Readonly<{ children: ReactNode }>) {
  const actor = await resolveActorFromServer();

  if (!actor || !hasPermission(actor, 'admin.access')) {
    return (
      <main className="grid min-h-dvh place-items-center bg-bg p-6 text-ink">
        <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 text-center shadow-sm">
          <h1 className="text-xl font-extrabold">403 — Acesso Negado</h1>
          <p className="mt-2 text-sm text-muted">
            Sua conta não possui permissão para acessar o painel administrativo da oficina.
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <Link
              href="/entrar?next=/admin"
              className="inline-flex min-h-11 items-center rounded-xl border border-border bg-bg px-4 text-sm font-bold text-ink hover:border-ink"
            >
              Trocar Conta
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-11 items-center rounded-xl bg-ink px-4 text-sm font-bold text-white"
            >
              Voltar à Loja
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return <AdminShell actor={actor}>{children}</AdminShell>;
}
