import { createSupabaseServiceRoleClient } from '@/lib/supabase/server';
import {
  checkAiIpRateLimit,
  ESTIMATED_COST_BRL,
  getAiLimitsAndStats,
  hashClientIp,
  lookupAiCache,
  recordAiUsage,
  saveAiCache,
  verifyTurnstileToken,
} from './ai-guard';
import { generateWithGeminiImage, parseImageDataUrl } from './gemini-provider';
import { generateWithAiSimulator } from './simulator-provider';
import type { AiAction } from './types';

export class AiGuardError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(message: string, statusCode: number, code: string) {
    super(message);
    this.name = 'AiGuardError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function getActiveAiProviderMode(): 'gemini' | 'simulator' {
  return process.env.GEMINI_API_KEY?.trim() ? 'gemini' : 'simulator';
}

function getExtensionForMime(mimeType: string): string {
  if (mimeType === 'image/jpeg') return 'jpg';
  if (mimeType === 'image/webp') return 'webp';
  return 'png';
}

/**
 * Orquestra todas as 5 camadas de proteção da IA:
 * 1. Rate limit por IP (Upstash Redis ou janela em memória)
 * 2. Anti-bot Cloudflare Turnstile
 * 3. Cache inteligente SHA-256 (`ai_cache`)
 * 4. Circuit Breaker global diário (`ai_daily_budget_brl`)
 * 5. Carteira diária unificada por usuário (`ai_daily_limit_per_user`)
 */
export async function runGuardedAiGeneration(params: {
  userId: string;
  rawIp: string;
  action: AiAction;
  paramHash: string;
  imageDataUrl: string;
  prompt: string;
  turnstileToken?: string;
}): Promise<{
  imageUrl: string;
  cached: boolean;
  remainingCredits: number;
  provider: 'cache' | 'gemini' | 'simulator';
}> {
  const ipHash = hashClientIp(params.rawIp);

  const rl = await checkAiIpRateLimit(ipHash, 12);
  if (!rl.allowed) {
    throw new AiGuardError(
      'Muitas solicitações em sequência. Aguarde 1 minuto e tente novamente.',
      429,
      'IP_RATE_LIMITED',
    );
  }

  const turnstile = await verifyTurnstileToken(params.turnstileToken, params.rawIp);
  if (!turnstile.ok) {
    throw new AiGuardError(
      turnstile.error ?? 'Falha na verificação anti-bot.',
      403,
      'TURNSTILE_FAILED',
    );
  }

  const stats = await getAiLimitsAndStats(params.userId);
  const remainingNow = Math.max(0, stats.dailyLimit - stats.usedToday);

  // Cache SHA-256: retorno instantâneo sem gastar crédito nem API
  const cachedUrl = await lookupAiCache(params.paramHash);
  if (cachedUrl) {
    return {
      imageUrl: cachedUrl,
      cached: true,
      remainingCredits: remainingNow,
      provider: 'cache',
    };
  }

  if (stats.isBudgetExhausted) {
    throw new AiGuardError(
      'Limite diário global de geração com IA atingido hoje. A prévia 3D gratuita continua 100% disponível.',
      503,
      'DAILY_BUDGET_REACHED',
    );
  }

  if (stats.usedToday >= stats.dailyLimit) {
    throw new AiGuardError(
      `Você atingiu sua cota de ${stats.dailyLimit} gerações gratuitas com IA hoje. Volte amanhã!`,
      429,
      'DAILY_QUOTA_EXCEEDED',
    );
  }

  const parsedImg = parseImageDataUrl(params.imageDataUrl);
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_IMAGE_MODEL?.trim() || 'gemini-2.5-flash-image';

  let generated: { buffer: Buffer; mimeType: string };
  let usedProvider: 'gemini' | 'simulator';

  if (apiKey) {
    generated = await generateWithGeminiImage({
      apiKey,
      model,
      prompt: params.prompt,
      imageBase64: parsedImg.base64,
      mimeType: parsedImg.mimeType,
    });
    usedProvider = 'gemini';
  } else {
    if (process.env.NODE_ENV === 'production') {
      throw new AiGuardError(
        'GEMINI_API_KEY não configurada no servidor de produção.',
        503,
        'AI_NOT_CONFIGURED',
      );
    }
    generated = generateWithAiSimulator({
      imageBase64: parsedImg.base64,
      mimeType: parsedImg.mimeType,
    });
    usedProvider = 'simulator';
  }

  const ext = getExtensionForMime(generated.mimeType);
  const storagePath = `${params.action}/${params.paramHash.slice(0, 24)}.${ext}`;
  const adminClient = createSupabaseServiceRoleClient();

  const { error: uploadError } = await adminClient.storage
    .from('ai-outputs')
    .upload(storagePath, generated.buffer, {
      contentType: generated.mimeType,
      upsert: true,
    });

  if (uploadError) {
    throw new Error(`Falha ao salvar imagem de IA no Storage: ${uploadError.message}`);
  }

  const { data: pub } = adminClient.storage.from('ai-outputs').getPublicUrl(storagePath);
  const imageUrl = pub.publicUrl;

  await Promise.all([
    saveAiCache(params.paramHash, params.action, imageUrl),
    recordAiUsage({
      userId: params.userId,
      action: params.action,
      estimatedCostBrl: usedProvider === 'gemini' ? ESTIMATED_COST_BRL[params.action] : 0.01,
      ipHash,
    }),
  ]);

  return {
    imageUrl,
    cached: false,
    remainingCredits: Math.max(0, stats.dailyLimit - (stats.usedToday + 1)),
    provider: usedProvider,
  };
}
