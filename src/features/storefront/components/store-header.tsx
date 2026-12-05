'use client';

import { Menu, Package, ShoppingBag, X } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AccountMenu, type AccountMenuUser } from '@/features/auth/components/account-menu';
import { useLocalCart } from '../hooks/use-local-cart';
import { CART_OPEN_EVENT } from '../lib/local-cart';
import { CartDrawer } from './cart-drawer';

export interface StoreHeaderProps {
  user?: AccountMenuUser | null;
}

export function StoreHeader({ user = null }: StoreHeaderProps) {
  const { count } = useLocalCart();
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleOpenCart = () => {
      setIsMobileMenuOpen(false);
      setIsCartOpen(true);
    };
    window.addEventListener(CART_OPEN_EVENT, handleOpenCart);
    return () => window.removeEventListener(CART_OPEN_EVENT, handleOpenCart);
  }, []);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-surface/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen((v) => !v)}
              aria-expanded={isMobileMenuOpen}
              aria-label={isMobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
              className="grid min-h-11 min-w-11 place-items-center rounded-xl border border-border bg-surface text-ink sm:hidden cursor-pointer"
            >
              {isMobileMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>

            <Link href="/" className="flex min-h-11 items-center" aria-label="Okiitech — Início">
              <Image
                src="/images/okiitech-logo.png"
                alt="Okiitech"
                width={750}
                height={367}
                priority
                className="h-9 w-auto object-contain sm:h-10"
              />
            </Link>
          </div>

          <nav className="hidden items-center gap-1 sm:flex" aria-label="Navegação principal">
            <Link
              href="/"
              className="inline-flex min-h-11 items-center rounded-lg px-3.5 text-sm font-semibold text-muted transition-colors hover:bg-kraft-soft hover:text-ink"
            >
              Início
            </Link>
            <Link
              href="/#modelos"
              className="inline-flex min-h-11 items-center rounded-lg px-3.5 text-sm font-semibold text-muted transition-colors hover:bg-kraft-soft hover:text-ink"
            >
              Modelos
            </Link>
            <Link
              href="/#como-funciona"
              className="inline-flex min-h-11 items-center rounded-lg px-3.5 text-sm font-semibold text-muted transition-colors hover:bg-kraft-soft hover:text-ink"
            >
              Como funciona
            </Link>
            <Link
              href="/#duvidas"
              className="inline-flex min-h-11 items-center rounded-lg px-3.5 text-sm font-semibold text-muted transition-colors hover:bg-kraft-soft hover:text-ink"
            >
              Dúvidas
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <AccountMenu user={user} />

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              aria-label={`Sacola, ${count} ${count === 1 ? 'item' : 'itens'}`}
              title="Sacola"
              className="relative grid min-h-11 min-w-11 place-items-center rounded-full border border-border bg-surface text-ink transition-[border-color,transform] duration-150 hover:border-ink active:scale-[0.97] cursor-pointer"
            >
              <ShoppingBag className="size-5 text-kraft" />
              {count > 0 ? (
                <span className="absolute -top-1 -right-1 grid min-w-5 place-items-center rounded-full bg-ink px-1.5 text-[11px] leading-5 font-extrabold text-white">
                  {count}
                </span>
              ) : null}
            </button>
          </div>
        </div>

        {isMobileMenuOpen ? (
          <nav
            aria-label="Navegação mobile"
            className="border-t border-border bg-surface px-4 py-3 sm:hidden"
          >
            <div className="flex flex-col gap-1">
              <Link
                href="/"
                onClick={() => setIsMobileMenuOpen(false)}
                className="flex min-h-11 items-center rounded-xl px-3 text-sm font-bold text-ink hover:bg-kraft-soft"
              >
                Início
              </Link>
              <Link
                href="/#modelos"
                onClick={() => setIsMobileMenuOpen(false)}
                className="flex min-h-11 items-center rounded-xl px-3 text-sm font-bold text-ink hover:bg-kraft-soft"
              >
                Modelos
              </Link>
              <Link
                href="/#como-funciona"
                onClick={() => setIsMobileMenuOpen(false)}
                className="flex min-h-11 items-center rounded-xl px-3 text-sm font-bold text-ink hover:bg-kraft-soft"
              >
                Como funciona
              </Link>
              <Link
                href="/#duvidas"
                onClick={() => setIsMobileMenuOpen(false)}
                className="flex min-h-11 items-center rounded-xl px-3 text-sm font-bold text-ink hover:bg-kraft-soft"
              >
                Dúvidas Frequentes
              </Link>
              <Link
                href="/meus-pedidos"
                onClick={() => setIsMobileMenuOpen(false)}
                className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-bold text-kraft-deep hover:bg-kraft-soft"
              >
                <Package className="size-4" />
                Meus Pedidos
              </Link>
            </div>
          </nav>
        ) : null}
      </header>

      <CartDrawer isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />
    </>
  );
}
StoreHeader.displayName = 'StoreHeader';
