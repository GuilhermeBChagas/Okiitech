import { redirect } from 'next/navigation';
import { CustomerOrdersList } from '@/features/orders/components/customer-orders-list';
import { getCustomerOrdersPage } from '@/features/orders/services/customer-orders-server';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function MyOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  if (!isSupabaseConfigured()) {
    redirect('/entrar?next=/meus-pedidos');
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/entrar?next=/meus-pedidos');
  }

  const { page } = await searchParams;
  const pageNum = Math.max(1, Number.parseInt(page ?? '1', 10) || 1);
  const result = await getCustomerOrdersPage(user.id, pageNum);

  return (
    <main className="mx-auto max-w-4xl px-4 py-7 sm:px-6 sm:py-10">
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold tracking-tight text-ink">Meus Pedidos</h1>
        <p className="mt-1 text-sm text-muted">
          Acompanhe o status de corte a laser, envio desmontado e rastreio dos seus pedidos.
        </p>
      </div>

      <CustomerOrdersList
        orders={result.orders}
        totalCount={result.totalCount}
        page={result.page}
        pageSize={result.pageSize}
      />
    </main>
  );
}
