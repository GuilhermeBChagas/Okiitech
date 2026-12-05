'use client';

import { ChevronDown, LogIn, LogOut, type LucideIcon, Package } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { toast } from 'sonner';
import { signOutCurrentUser } from '../services/auth-service';

export interface AccountMenuUser {
  email: string;
  fullName?: string;
}

export interface AccountMenuProps {
  user: AccountMenuUser | null;
}

interface AccountMenuItem {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
}

/**
 * Ações do menu do cliente. Para adicionar novas ações basta incluir um item aqui.
 * Regra estrita: NUNCA incluir link para `/admin` neste menu público.
 */
const ACCOUNT_MENU_ITEMS: readonly AccountMenuItem[] = [
  { id: 'orders', label: 'Meus pedidos', href: '/meus-pedidos', icon: Package },
];

const MENU_ITEM_CLASS =
  'flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm font-bold text-ink transition-colors hover:bg-kraft-soft focus-visible:bg-kraft-soft focus-visible:outline-none cursor-pointer';

/**
 * Menu de conta pública no cabeçalho da loja (avatar + primeiro nome com lista de ações).
 */
export function AccountMenu({ user }: AccountMenuProps) {
  const router = useRouter();
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    const focusables = () =>
      Array.from(
        rootRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)') ?? [],
      );
    focusables()[0]?.focus();

    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
        return;
      }
      const items = focusables();
      if (items.length === 0) return;
      const current = items.indexOf(document.activeElement as HTMLElement);
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        items[(current + 1) % items.length]?.focus();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        items[(current - 1 + items.length) % items.length]?.focus();
      } else if (event.key === 'Home') {
        event.preventDefault();
        items[0]?.focus();
      } else if (event.key === 'End') {
        event.preventDefault();
        items[items.length - 1]?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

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
  const initial = firstName.charAt(0).toUpperCase();

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await signOutCurrentUser();
      setIsOpen(false);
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
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        aria-label={`Menu da conta de ${rawName}`}
        title={`Conectado como ${user.email}`}
        onClick={() => setIsOpen((v) => !v)}
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-surface pr-3 pl-1.5 text-sm font-bold text-ink transition-[border-color,transform] duration-150 hover:border-ink active:scale-[0.97] cursor-pointer"
      >
        <span
          aria-hidden="true"
          className="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-xs font-extrabold text-white"
        >
          {initial}
        </span>
        <span className="hidden max-w-28 truncate sm:inline">{firstName}</span>
        <ChevronDown
          aria-hidden="true"
          className={`hidden size-4 text-muted transition-transform duration-150 sm:block motion-reduce:transition-none ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen ? (
        <>
          <div
            aria-hidden="true"
            className="fixed inset-0 z-40 bg-ink/30 transition-opacity duration-150 starting:opacity-0 motion-reduce:transition-none sm:hidden"
          />
          <div
            id={menuId}
            role="menu"
            aria-label="Ações da conta"
            className="fixed inset-x-0 bottom-0 z-50 rounded-t-3xl border border-border bg-surface p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-xl transition-[opacity,transform] duration-150 ease-out starting:translate-y-2 starting:opacity-0 motion-reduce:transition-none sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:bottom-auto sm:mt-2 sm:w-64 sm:rounded-2xl sm:p-2 sm:pb-2 sm:starting:-translate-y-1"
          >
            <div className="border-b border-border px-3 pt-1 pb-2.5">
              <div className="truncate text-sm font-extrabold text-ink">{rawName}</div>
              <div className="truncate text-xs font-medium text-muted">{user.email}</div>
            </div>

            <div className="space-y-0.5 py-1.5">
              {ACCOUNT_MENU_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    role="menuitem"
                    onClick={() => setIsOpen(false)}
                    className={MENU_ITEM_CLASS}
                  >
                    <Icon className="size-4 text-kraft" />
                    {item.label}
                  </Link>
                );
              })}
            </div>

            <div className="border-t border-border pt-1.5">
              <button
                type="button"
                role="menuitem"
                onClick={handleSignOut}
                disabled={isSigningOut}
                className={`${MENU_ITEM_CLASS} text-status-err-fg disabled:opacity-50`}
              >
                <LogOut className="size-4" />
                Sair
              </button>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
AccountMenu.displayName = 'AccountMenu';
