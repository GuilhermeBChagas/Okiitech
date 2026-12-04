import { type NextRequest, NextResponse } from 'next/server';
import { computeAiParamHash, computeSha256 } from '@/lib/ai/ai-guard';
import { AiGuardError, runGuardedAiGeneration } from '@/lib/ai/ai-orchestrator';
import { buildCleanLogoPrompt } from '@/lib/ai/gemini-provider';
import { cleanLogoRequestSchema } from '@/lib/ai/types';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function POST(request: NextRequest) {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json({ error: 'Supabase não configurado.' }, { status: 503 });
    }

    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: 'Faça login para limpar sua logo/brasão com IA.', code: 'UNAUTHENTICATED' },
        { status: 401 },
      );
    }

    const body = await request.json();
    const parsed = cleanLogoRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Imagem inválida.' },
        { status: 400 },
      );
    }

    const paramHash = computeAiParamHash('clean_logo', {
      imgHash: computeSha256(parsed.data.imageDataUrl),
      promptVersion: 'v2',
    });

    const rawIp =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      request.headers.get('x-real-ip') ||
      '127.0.0.1';

    const result = await runGuardedAiGeneration({
      userId: user.id,
      rawIp,
      action: 'clean_logo',
      paramHash,
      imageDataUrl: parsed.data.imageDataUrl,
      prompt: buildCleanLogoPrompt(),
      turnstileToken: parsed.data.turnstileToken,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    if (err instanceof AiGuardError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.statusCode });
    }
    const message = err instanceof Error ? err.message : 'Erro ao limpar brasão com IA.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
