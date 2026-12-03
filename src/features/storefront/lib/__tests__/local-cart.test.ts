import { describe, expect, it } from 'vitest';
import {
  calculatePixPrice,
  getCartItemSignature,
  type LocalCartItem,
  recalculateCartItem,
} from '../local-cart';

function makeCartItem(overrides: Partial<LocalCartItem> = {}): LocalCartItem {
  return {
    id: 'item-1',
    modelSlug: 'tampa-articulada',
    modelName: 'Caixa Tampa Articulada',
    materialCode: 'kraft',
    materialName: 'Papel Kraft 300g',
    widthCm: 12,
    depthCm: 9,
    heightCm: 6,
    lidStyle: 'flat',
    qty: 10,
    unitPriceBrl: 5.5,
    totalBrl: 55,
    weightKg: 0.4,
    textSummary: 'CAFÉ ARTESANAL',
    hasLogo: false,
    customization: {
      version: 2,
      layers: [
        {
          kind: 'text',
          face: 'top',
          text: 'CAFÉ ARTESANAL',
          fontId: 'montserrat',
          style: 'fill',
          sizePercent: 85,
          posXPercent: 50,
          posYPercent: 50,
          rotationDeg: 0,
        },
      ],
    },
    thumbnailDataUrl: null,
    ...overrides,
  };
}

describe('local-cart', () => {
  it('gera assinaturas iguais para configurações equivalentes e distintas ao mudar medidas/texto', () => {
    const a = makeCartItem({ id: 'a', qty: 10 });
    const b = makeCartItem({ id: 'b', qty: 25 });
    const c = makeCartItem({ id: 'c', widthCm: 14 });

    expect(getCartItemSignature(a)).toBe(getCartItemSignature(b));
    expect(getCartItemSignature(a)).not.toBe(getCartItemSignature(c));
  });

  it('recalcula desconto progressivo ao aumentar quantidade e respeita o mínimo do material', () => {
    const base = makeCartItem({ qty: 10 });
    const at10 = recalculateCartItem(base, 10);
    const at50 = recalculateCartItem(base, 50);
    const belowMin = recalculateCartItem(base, 2);

    expect(belowMin.qty).toBe(10);
    expect(at50.qty).toBe(50);
    expect(at50.unitPriceBrl).toBeLessThanOrEqual(at10.unitPriceBrl);
    expect(at50.totalBrl).toBe(Number((at50.unitPriceBrl * 50).toFixed(2)));
  });

  it('calcula corretamente o desconto Pix e a economia em reais', () => {
    const res = calculatePixPrice(200, 5);
    expect(res.savingsBrl).toBe(10);
    expect(res.pixTotalBrl).toBe(190);
  });
});
