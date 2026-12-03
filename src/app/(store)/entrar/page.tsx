import { redirect } from 'next/navigation';
import { AuthForm } from '@/features/auth/components/auth-form';
import { sanitizeNextPath } from '@/features/auth/services/auth-service';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const safeNext = sanitizeNextPath(next, '/meus-pedidos');

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        redirect(safeNext);
      }
    } catch {
      // Segue renderizando formulário se sessão ainda não estiver válida
    }
  }

  const isGoogleEnabled = process.env.NEXT_PUBLIC_SUPABASE_GOOGLE_ENABLED === 'true';

  return (
    <main className="mx-auto flex max-w-6xl flex-col items-center justify-center px-4 py-10 sm:px-6 sm:py-16">
      <AuthForm nextPath={safeNext} isGoogleEnabled={isGoogleEnabled} />
    </main>
  );
}
