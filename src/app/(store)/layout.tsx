import type { AccountMenuUser } from '@/features/auth/components/account-menu';
import { StoreFooter } from '@/features/storefront/components/store-footer';
import { StoreHeader } from '@/features/storefront/components/store-header';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export default async function StoreLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  let publicUser: AccountMenuUser | null = null;

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user?.email) {
        const metaName =
          typeof user.user_metadata?.full_name === 'string'
            ? user.user_metadata.full_name
            : undefined;
        publicUser = {
          email: user.email,
          fullName: metaName,
        };
      }
    } catch {
      publicUser = null;
    }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-bg text-ink">
      <StoreHeader user={publicUser} />
      <div className="flex-1">{children}</div>
      <StoreFooter />
    </div>
  );
}
