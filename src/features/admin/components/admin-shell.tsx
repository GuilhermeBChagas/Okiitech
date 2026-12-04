'use client';

import {
  ClipboardList,
  Cpu,
  Layers,
  LayoutGrid,
  LogOut,
  Settings,
  ShieldCheck,
  Store,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { signOutCurrentUser } from '@/features/auth/services/auth-service';
import { type ActorContext, hasPermission, type PermissionKey } from '@/lib/rbac/permissions';
import { cn } from '@/lib/utils';

interface AdminNavItem {
  href: string;
  label: string;
  permission: PermissionKey;
  icon: ReactNode;
}

const ADMIN_NAV_ITEMS: readonly AdminNavItem[] = [
  {
    href: '/admin',
    label: 'Fila de Corte',
    permission: 'orders.view',
    icon: <ClipboardList className="size-4" />,
  },
  {
    href: '/admin/planos-corte',
    label: 'Planos de Corte',
    permission: 'cut_batches.view',
    icon: <LayoutGrid className="size-4" />,
  },
  {
    href: '/admin/materiais',
    label: 'Materiais',
    permission: 'materials.calibrate',
    icon: <Layers className="size-4" />,
  },
  {
    href: '/admin/configuracoes',
    label: 'Configurações',
    permission: 'settings.manage',
    icon: <Settings className="size-4" />,
  },
  {
    href: '/admin/cad-lab',
    label: 'Bancada CAD',
    permission: 'cad.lab',
    icon: <Cpu className="size-4" />,
  },
  {
    href: '/admin/permissoes',
    label: 'Permissões',
    permission: 'rbac.manage',
    icon: <ShieldCheck className="size-4" />,
  },
];

export interface AdminShellProps {
  actor: ActorContext;
  children: ReactNode;
}

export function AdminShell({ actor, children }: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  const visibleItems = ADMIN_NAV_ITEMS.filter((item) => hasPermission(actor, item.permission));

  const handleLogout = async () => {
    try {
      await signOutCurrentUser();
      toast.success('Sessão encerrada.');
      router.push('/entrar');
      router.refresh();
    } catch {
      toast.error('Erro ao encerrar sessão.');
    }
  };

  return (
    <div className="min-h-dvh bg-bg text-ink lg:flex">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-border lg:bg-surface">
        <div className="border-b border-border px-5 py-4">
          <div className="flex items-center gap-2.5 font-extrabold">
            <span className="grid size-8 place-items-center rounded-lg border border-border bg-bg">
              <Image
                src="/images/okiitech-icon.png"
                alt="Okiitech"
                width={22}
                height={22}
                className="size-5 object-contain"
              />
            </span>
            <div>
              <div className="text-sm leading-tight">Okiitech Oficina</div>
              <div className="text-[11px] font-medium text-muted">Painel Privado (mm)</div>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <Badge variant="ok">{actor.role}</Badge>
            <span className="truncate text-[11px] text-muted">{actor.email}</span>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Menu administrativo">
          {visibleItems.map((item) => {
            const isActive =
              item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex min-h-11 items-center gap-2.5 rounded-xl px-3.5 text-sm font-bold transition-colors',
                  isActive ? 'bg-ink text-white' : 'text-muted hover:bg-kraft-soft hover:text-ink',
                )}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-border p-3">
          <Link
            href="/"
            className="flex min-h-11 items-center gap-2.5 rounded-xl border border-border bg-bg px-3.5 text-xs font-bold text-ink hover:border-ink"
          >
            <Store className="size-4 text-kraft" />
            <span>Voltar para Loja</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-11 w-full items-center gap-2.5 rounded-xl border border-border bg-surface px-3.5 text-xs font-bold text-muted hover:border-ink hover:text-ink cursor-pointer"
          >
            <LogOut className="size-4" />
            <span>Sair</span>
          </button>
        </div>
      </aside>

      {/* Conteúdo + Header Mobile */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-border bg-surface/95 px-4 py-3 backdrop-blur-md lg:hidden">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-extrabold">
              <span className="grid size-8 place-items-center rounded-lg border border-border bg-bg">
                <Image
                  src="/images/okiitech-icon.png"
                  alt="Okiitech"
                  width={22}
                  height={22}
                  className="size-5 object-contain"
                />
              </span>
              <span className="text-sm">Oficina Okiitech</span>
              <Badge variant="ok">{actor.role}</Badge>
            </div>
            <div className="flex items-center gap-1.5">
              <Link
                href="/"
                aria-label="Voltar para loja"
                className="grid min-h-11 min-w-11 place-items-center rounded-xl border border-border bg-bg text-ink"
              >
                <Store className="size-4" />
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sair"
                className="grid min-h-11 min-w-11 place-items-center rounded-xl border border-border bg-bg text-muted cursor-pointer"
              >
                <LogOut className="size-4" />
              </button>
            </div>
          </div>

          {visibleItems.length > 0 ? (
            <nav
              className="mt-2.5 flex gap-1.5 overflow-x-auto pb-1"
              aria-label="Navegação administrativa mobile"
            >
              {visibleItems.map((item) => {
                const isActive =
                  item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      'inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-bold',
                      isActive ? 'bg-ink text-white' : 'border border-border bg-bg text-muted',
                    )}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          ) : null}
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
AdminShell.displayName = 'AdminShell';
