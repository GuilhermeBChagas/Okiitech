import { describe, expect, it } from 'vitest';
import { calculateQuote } from '@/lib/pricing';
import { evaluateStudioDesign } from '../client';
import { generateBoxCadDesign } from '../index';

describe('Paridade CAD Client × Server', () => {
  it('produz bounding box, folha, rotação 90°, preço e peso idênticos sem texto', () => {
    const input = {
      modelSlug: 'tampa-articulada' as const,
      materialCode: 'kraft',
      widthMm: 180,
      depthMm: 140,
      heightMm: 80,
      lidStyle: 'flat' as const,
      qty: 50,
    };

    const clientRes = evaluateStudioDesign(input);
    const serverRes = generateBoxCadDesign(input);
    const serverQuote = calculateQuote({
      material: serverRes.material,
      boundingBoxMm: serverRes.boundingBox,
      lengthsMm: serverRes.lengthsMm,
      qty: input.qty,
    });

    expect(clientRes.fitsSheet).toBe(serverRes.fitsSheet);
    expect(clientRes.wasRotated90).toBe(serverRes.wasRotated90);
    expect(clientRes.boundingBox.width).toBeCloseTo(serverRes.boundingBox.width, 3);
    expect(clientRes.boundingBox.height).toBeCloseTo(serverRes.boundingBox.height, 3);
    expect(clientRes.quote.unitPriceBrl).toBe(serverQuote.unitPriceBrl);
    expect(clientRes.quote.weightKg).toBe(serverQuote.weightKg);
  });
});
