import { describe, expect, it } from 'vitest';
import { getMaterialByCode } from '@/config/app';
import { generateBoxCadDesign } from '../cad';
import { calculateQuote } from '../pricing';

describe('Pricing & flat-pack weight calculation', () => {
  it('aplica desconto progressivo e calcula peso desmontado', () => {
    const kraft = getMaterialByCode('kraft')!;
    const design = generateBoxCadDesign({
      modelSlug: 'tampa-articulada',
      materialCode: 'kraft',
      widthMm: 120,
      depthMm: 90,
      heightMm: 60,
      lidStyle: 'flat',
      qty: 10,
    });

    const q10 = calculateQuote({
      material: kraft,
      boundingBoxMm: design.boundingBox,
      lengthsMm: design.lengthsMm,
      qty: 10,
    });

    const q100 = calculateQuote({
      material: kraft,
      boundingBoxMm: design.boundingBox,
      lengthsMm: design.lengthsMm,
      qty: 100,
    });

    expect(q10.isBelowMinQty).toBe(false);
    expect(q100.discountLabel).toBe('-25%');
    expect(q100.unitPriceBrl).toBeLessThanOrEqual(q10.unitPriceBrl);
    expect(q100.weightKg).toBeGreaterThan(q10.weightKg);
  });
});
