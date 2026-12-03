import type { AiStatusSummary, StudioMockupScene } from '@/lib/ai/types';
import type { BoxModelSlug } from '@/lib/cad/types';

export interface AiGenerationResponse {
  imageUrl: string;
  cached: boolean;
  remainingCredits: number;
  provider: 'cache' | 'gemini' | 'simulator';
}

async function parseAiResponse<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string } & T;
  if (!res.ok) {
    throw new Error(data.error ?? `Erro HTTP ${res.status}`);
  }
  return data;
}

export async function fetchAiStatus(): Promise<AiStatusSummary> {
  const res = await fetch('/api/ai/status', { cache: 'no-store' });
  return parseAiResponse(res);
}

export async function generateStudioMockupAi(params: {
  imageDataUrl: string;
  scene: StudioMockupScene;
  modelSlug: BoxModelSlug;
  materialCode: string;
  widthCm: number;
  depthCm: number;
  heightCm: number;
  customizationHash: string;
  turnstileToken?: string;
}): Promise<AiGenerationResponse> {
  const res = await fetch('/api/ai/studio-mockup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseAiResponse(res);
}

export async function cleanLogoWithAi(params: {
  imageDataUrl: string;
  turnstileToken?: string;
}): Promise<AiGenerationResponse> {
  const res = await fetch('/api/ai/clean-logo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseAiResponse(res);
}
