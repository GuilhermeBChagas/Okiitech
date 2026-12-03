import { NextResponse } from 'next/server';
import { getAiLimitsAndStats } from '@/lib/ai/ai-guard';
import { getActiveAiProviderMode } from '@/lib/ai/ai-orchestrator';
import type { AiStatusSummary } from '@/lib/ai/types';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function GET() {
  const providerMode = getActiveAiProviderMode();
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || null;

  if (!isSupabaseConfigured()) {
    const empty: AiStatusSummary = {
      authenticated: false,
      dailyLimit: 3,
      usedToday: 0,
      remainingCredits: 0,
      isBudgetExhausted: false,
      providerMode,
      turnstileSiteKey,
    };
    return NextResponse.json(empty, { headers: { 'Cache-Control': 'no-store' } });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const stats = await getAiLimitsAndStats(user?.id);
    const summary: AiStatusSummary = {
      authenticated: Boolean(user),
      dailyLimit: stats.dailyLimit,
      usedToday: user ? stats.usedToday : 0,
      remainingCredits: user ? Math.max(0, stats.dailyLimit - stats.usedToday) : 0,
      isBudgetExhausted: stats.isBudgetExhausted,
      providerMode,
      turnstileSiteKey,
    };

    return NextResponse.json(summary, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json(
      {
        authenticated: false,
        dailyLimit: 3,
        usedToday: 0,
        remainingCredits: 0,
        isBudgetExhausted: false,
        providerMode,
        turnstileSiteKey,
      } satisfies AiStatusSummary,
      { headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
