import crypto from 'node:crypto';
import { createSupabaseServiceRoleClient } from '@/lib/supabase/server';
import type { AiAction } from './types';

export const ESTIMATED_COST_BRL: Record<AiAction, number> = {
  studio_mockup: 0.22,
  clean_logo: 0.14,
};

const memoryRateWindow = new Map<string, number[]>();

export function computeSha256(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

/**
 * Gera hash SHA-256 determinístico ordenando todas as chaves de entrada.
 */
export function computeAiParamHash(
  action: AiAction,
  parts: Record<string, string | number>,
): string {
  const ordered = Object.keys(parts)
    .sort()
    .map((k) => `${k}=${String(parts[k])}`)
    .join('&');
  return computeSha256(`${action}::${ordered}`);
}

export function hashClientIp(rawIp: string): string {
  const salt = process.env.PAYMENT_WEBHOOK_SECRET ?? 'caixalab-ip-salt';
  return computeSha256(`${salt}:${rawIp}`).slice(0, 32);
}

/**
 * Valida token Cloudflare Turnstile quando `TURNSTILE_SECRET_KEY` estiver configurado.
 * Em dev local sem chave, libera automaticamente; em produção sem chave, bloqueia.
 */
export async function verifyTurnstileToken(
  token: string | undefined,
  rawIp: string,
): Promise<{ ok: boolean; error?: string }> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      return { ok: false, error: 'Proteção anti-bot Turnstile não configurada em produção.' };
    }
    return { ok: true };
  }

  if (!token?.trim()) {
    return { ok: false, error: 'Validação anti-bot (Turnstile) obrigatória.' };
  }

  try {
    const body = new URLSearchParams({
      secret,
      response: token.trim(),
      remoteip: rawIp,
    });
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    if (!res.ok) {
      return { ok: false, error: 'Falha ao validar desafio anti-bot.' };
    }
    const json = (await res.json()) as { success?: boolean };
    if (!json.success) {
      return { ok: false, error: 'Desafio anti-bot inválido ou expirado.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Erro de comunicação com Cloudflare Turnstile.' };
  }
}

/**
 * Rate limit por IP usando Upstash Redis REST quando configurado,
 * ou janela deslizante em memória no ambiente local.
 */
export async function checkAiIpRateLimit(
  ipHash: string,
  maxPerMinute = 10,
): Promise<{ allowed: boolean; remaining: number }> {
  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (upstashUrl && upstashToken) {
    try {
      const key = `caixalab:ai:rl:${ipHash}`;
      const res = await fetch(`${upstashUrl}/pipeline`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${upstashToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify([
          ['INCR', key],
          ['EXPIRE', key, 60, 'NX'],
        ]),
      });

      if (res.ok) {
        const data = (await res.json()) as Array<{ result?: number }>;
        const count = Number(data?.[0]?.result ?? 1);
        return {
          allowed: count <= maxPerMinute,
          remaining: Math.max(0, maxPerMinute - count),
        };
      }
    } catch {
      // Fallback para janela em memória caso Upstash falhe transitoriamente
    }
  }

  const now = Date.now();
  const cutoff = now - 60_000;
  const current = (memoryRateWindow.get(ipHash) ?? []).filter((ts) => ts > cutoff);
  if (current.length >= maxPerMinute) {
    memoryRateWindow.set(ipHash, current);
    return { allowed: false, remaining: 0 };
  }
  current.push(now);
  memoryRateWindow.set(ipHash, current);
  return { allowed: true, remaining: Math.max(0, maxPerMinute - current.length) };
}

export function getStartOfUtcDayIso(): string {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  ).toISOString();
}

export async function getAiLimitsAndStats(userId?: string): Promise<{
  dailyLimit: number;
  dailyBudgetBrl: number;
  usedToday: number;
  spentTodayBrl: number;
  isBudgetExhausted: boolean;
}> {
  const adminClient = createSupabaseServiceRoleClient();
  const startOfDay = getStartOfUtcDayIso();

  const [settingsRes, todayLogsRes] = await Promise.all([
    adminClient
      .from('system_settings')
      .select('key, value_json')
      .in('key', ['ai_daily_limit_per_user', 'ai_daily_budget_brl']),
    adminClient
      .from('ai_usage_logs')
      .select('user_id, estimated_cost_brl')
      .gte('created_at', startOfDay),
  ]);

  let dailyLimit = 3;
  let dailyBudgetBrl = 20;
  for (const row of settingsRes.data ?? []) {
    const val = Number(row.value_json);
    if (row.key === 'ai_daily_limit_per_user' && Number.isFinite(val)) {
      dailyLimit = Math.max(0, Math.round(val));
    }
    if (row.key === 'ai_daily_budget_brl' && Number.isFinite(val)) {
      dailyBudgetBrl = Math.max(0, val);
    }
  }

  let spentTodayBrl = 0;
  let usedToday = 0;
  for (const log of todayLogsRes.data ?? []) {
    spentTodayBrl += Number(log.estimated_cost_brl ?? 0);
    if (userId && log.user_id === userId) {
      usedToday += 1;
    }
  }

  spentTodayBrl = Number(spentTodayBrl.toFixed(4));
  return {
    dailyLimit,
    dailyBudgetBrl,
    usedToday,
    spentTodayBrl,
    isBudgetExhausted: dailyBudgetBrl <= 0 || spentTodayBrl >= dailyBudgetBrl,
  };
}

export async function lookupAiCache(paramHash: string): Promise<string | null> {
  const adminClient = createSupabaseServiceRoleClient();
  const { data } = await adminClient
    .from('ai_cache')
    .select('result_url')
    .eq('param_hash', paramHash)
    .maybeSingle();

  return data?.result_url ?? null;
}

export async function saveAiCache(
  paramHash: string,
  action: AiAction,
  resultUrl: string,
): Promise<void> {
  const adminClient = createSupabaseServiceRoleClient();
  await adminClient.from('ai_cache').upsert(
    {
      param_hash: paramHash,
      action,
      result_url: resultUrl,
    },
    { onConflict: 'param_hash' },
  );
}

export async function recordAiUsage(params: {
  userId: string;
  action: AiAction;
  estimatedCostBrl: number;
  ipHash: string;
}): Promise<void> {
  const adminClient = createSupabaseServiceRoleClient();
  await adminClient.from('ai_usage_logs').insert({
    user_id: params.userId,
    action: params.action,
    estimated_cost_brl: params.estimatedCostBrl,
    ip_hash: params.ipHash,
  });
}
