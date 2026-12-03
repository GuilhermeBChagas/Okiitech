import { type NextRequest, NextResponse } from 'next/server';
import { computeAiParamHash, computeSha256 } from '@/lib/ai/ai-guard';
import { AiGuardError, runGuardedAiGeneration } from '@/lib/ai/ai-orchestrator';
import { buildStudioMockupPrompt } from '@/lib/ai/gemini-provider';
import { studioMockupRequestSchema } from '@/lib/ai/types';
import { getMaterialByCodeAdmin } from '@/lib/supabase/catalog-server';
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
        {
          error: 'Faça login para gerar Foto Realista de Estúdio com IA.',
          code: 'UNAUTHENTICATED',
        },
        { status: 401 },
      );
    }

    const body = await request.json();
    const parsed = studioMockupRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Parâmetros inválidos.' },
        { status: 400 },
      );
    }

    const mat = await getMaterialByCodeAdmin(parsed.data.materialCode);
    const materialName = mat?.name ?? parsed.data.materialCode;
    const dimensionsCm = `${parsed.data.widthCm}×${parsed.data.depthCm}×${parsed.data.heightCm} cm`;

    const paramHash = computeAiParamHash('studio_mockup', {
      modelSlug: parsed.data.modelSlug,
      materialCode: parsed.data.materialCode,
      widthCm: parsed.data.widthCm,
      depthCm: parsed.data.depthCm,
      heightCm: parsed.data.heightCm,
      scene: parsed.data.scene,
      customizationHash: parsed.data.customizationHash,
      imgHash: computeSha256(parsed.data.imageDataUrl).slice(0, 24),
    });

    const rawIp =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      request.headers.get('x-real-ip') ||
      '127.0.0.1';

    const result = await runGuardedAiGeneration({
      userId: user.id,
      rawIp,
      action: 'studio_mockup',
      paramHash,
      imageDataUrl: parsed.data.imageDataUrl,
      prompt: buildStudioMockupPrompt({
        scene: parsed.data.scene,
        materialName,
        dimensionsCm,
      }),
      turnstileToken: parsed.data.turnstileToken,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    if (err instanceof AiGuardError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.statusCode });
    }
    const message = err instanceof Error ? err.message : 'Erro ao gerar foto de estúdio com IA.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
