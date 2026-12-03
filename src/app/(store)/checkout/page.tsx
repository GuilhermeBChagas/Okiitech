import { redirect } from 'next/navigation';
import { CheckoutClient } from '@/features/checkout/components/checkout-client';
import { getPublicShopConfigServer } from '@/lib/supabase/catalog-server';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function CheckoutPage() {
  if (!isSupabaseConfigured()) {
    redirect('/entrar?next=/checkout');
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/entrar?next=/checkout');
  }

  const shopConfig = await getPublicShopConfigServer();
  const fullName =
    typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : '';

  return (
    <main className="mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-10">
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold tracking-tight text-ink">Finalizar Pedido</h1>
        <p className="mt-1 text-sm text-muted">
          Informe o endereço, selecione o frete desmontado e confirme sua personalização.
        </p>
      </div>

      <CheckoutClient
        defaultRecipientName={fullName}
        pixDiscountPercent={shopConfig.pixDiscountPercent}
      />
    </main>
  );
}
