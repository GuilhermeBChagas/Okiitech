import { describe, expect, it } from 'vitest';
import { checkAiIpRateLimit, computeAiParamHash } from '../ai-guard';
import { cleanLogoRequestSchema, studioMockupRequestSchema } from '../types';

const TINY_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

describe('AI Guard & Schemas (Fase 5)', () => {
  it('gera SHA-256 determinístico independente da ordem das chaves', () => {
    const h1 = computeAiParamHash('studio_mockup', {
      scene: 'rustic_table',
      modelSlug: 'tampa-articulada',
      widthCm: 12,
    });
    const h2 = computeAiParamHash('studio_mockup', {
      widthCm: 12,
      scene: 'rustic_table',
      modelSlug: 'tampa-articulada',
    });
    const h3 = computeAiParamHash('studio_mockup', {
      widthCm: 14,
      scene: 'rustic_table',
      modelSlug: 'tampa-articulada',
    });

    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
    expect(h1).toHaveLength(64);
  });

  it('aplica rate limit por IP em memória quando Upstash não está configurado', async () => {
    const ipHash = `test-ip-${Date.now()}`;
    const r1 = await checkAiIpRateLimit(ipHash, 2);
    const r2 = await checkAiIpRateLimit(ipHash, 2);
    const r3 = await checkAiIpRateLimit(ipHash, 2);

    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(false);
    expect(r3.remaining).toBe(0);
  });

  it('valida contratos Zod de studio-mockup e clean-logo', () => {
    expect(
      studioMockupRequestSchema.safeParse({
        imageDataUrl: TINY_PNG,
        scene: 'white_studio',
        modelSlug: 'tampa-articulada',
        materialCode: 'kraft',
        widthCm: 12,
        depthCm: 9,
        heightCm: 6,
        customizationHash: 'abc123',
      }).success,
    ).toBe(true);

    expect(
      cleanLogoRequestSchema.safeParse({
        imageDataUrl: TINY_PNG,
      }).success,
    ).toBe(true);

    expect(
      cleanLogoRequestSchema.safeParse({
        imageDataUrl: 'https://site.com/nao-aceito.png',
      }).success,
    ).toBe(false);
  });
});
