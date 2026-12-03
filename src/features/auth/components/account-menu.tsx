'use client';

import { LogIn, LogOut, Package, User } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { signOutCurrentUser } from '../services/auth-service';

export interface AccountMenuUser {
  email: string;
  fullName?: string;
}

export interface AccountMenuProps {
  user: AccountMenuUser | null;
}

/**
 * Menu de conta pública no cabeçalho da loja.
 * Regra estrita: NUNCA renderiza link para `/admin`.
 */
export function AccountMenu({ user }: AccountMenuProps) {
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);

  if (!user) {
    return (
      <Link
        href="/entrar"
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-surface px-3.5 text-sm font-bold text-ink transition-colors hover:border-ink"
      >
        <LogIn className="size-4 text-muted" />
        <span className="hidden sm:inline">Entrar</span>
      </Link>
    );
  }

  const rawName = user.fullName?.trim() || user.email.split('@')[0] || 'Conta';
  const firstName = rawName.split(/\s+/)[0] || rawName;

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await signOutCurrentUser();
      toast.success('Você saiu da sua conta.');
      router.push('/');
      router.refresh();
    } catch {
      toast.error('Não foi possível encerrar a sessão.');
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <div className="flex items-center gap-1.5">
      <Link
        href="/meus-pedidos"
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-surface px-3.5 text-sm font-bold text-ink transition-colors hover:border-ink"
        title={`Conectado como ${user.email}`}
      >
        <Package className="size-4 text-kraft" />
        <span className="hidden md:inline">Meus Pedidos</span>
        <span className="hidden lg:inline max-w-24 truncate font-semibold text-muted">
          • {firstName}
        </span>
        <span className="md:hidden sr-only">Meus Pedidos</span>
        <User className="size-4 md:hidden text-muted" />
      </Link>

      <button
        type="button"
        onClick={handleSignOut}
        disabled={isSigningOut}
        title="Sair da conta"
        aria-label="Sair da conta"
        className="grid min-h-11 min-w-11 place-items-center rounded-full border border-border bg-surface text-muted transition-colors hover:border-ink hover:text-ink cursor-pointer disabled:opacity-50"
      >
        <LogOut className="size-4" />
      </button>
    </div>
  );
}
AccountMenu.displayName = 'AccountMenu';
