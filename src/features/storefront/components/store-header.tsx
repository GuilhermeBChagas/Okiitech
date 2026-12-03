'use client';

import { ShoppingBag } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { AccountMenu, type AccountMenuUser } from '@/features/auth/components/account-menu';
import { useLocalCart } from '../hooks/use-local-cart';
import { CartDrawer } from './cart-drawer';

export interface StoreHeaderProps {
  user?: AccountMenuUser | null;
}

export function StoreHeader({ user = null }: StoreHeaderProps) {
  const { count } = useLocalCart();
  const [isCartOpen, setIsCartOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-surface/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link
            href="/"
            className="flex min-h-11 items-center gap-2.5 text-lg font-extrabold tracking-tight text-ink"
          >
            <span className="grid size-8 place-items-center rounded-lg bg-ink text-sm text-white">
              ▣
            </span>
            <span>CaixaLab</span>
          </Link>

          <nav className="hidden items-center gap-1 sm:flex" aria-label="Navegação principal">
            <Link
              href="/"
              className="min-h-11 inline-flex items-center rounded-lg px-3.5 text-sm font-semibold text-muted hover:bg-kraft-soft hover:text-ink"
            >
              Início
            </Link>
            <Link
              href="/#modelos"
              className="min-h-11 inline-flex items-center rounded-lg px-3.5 text-sm font-semibold text-muted hover:bg-kraft-soft hover:text-ink"
            >
              Modelos
            </Link>
            <Link
              href="/#como-funciona"
              className="min-h-11 inline-flex items-center rounded-lg px-3.5 text-sm font-semibold text-muted hover:bg-kraft-soft hover:text-ink"
            >
              Como funciona
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <AccountMenu user={user} />

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-bold text-ink transition-colors hover:border-ink cursor-pointer"
            >
              <ShoppingBag className="size-4 text-kraft" />
              <span>Sacola</span>
              <span className="rounded-full bg-cta px-2 py-0.5 text-xs font-extrabold text-white">
                {count}
              </span>
            </button>
          </div>
        </div>
      </header>

      <CartDrawer isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />
    </>
  );
}
StoreHeader.displayName = 'StoreHeader';
