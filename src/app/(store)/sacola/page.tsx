import { CartPageClient } from '@/features/checkout/components/cart-page-client';

export default function CartPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-10">
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold tracking-tight text-ink">Sua Sacola</h1>
        <p className="mt-1 text-sm text-muted">
          Revise medidas em centímetros, quantidade e simule o frete do envio desmontado.
        </p>
      </div>
      <CartPageClient />
    </main>
  );
}
