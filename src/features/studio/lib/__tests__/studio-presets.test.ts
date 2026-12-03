import { describe, expect, it } from 'vitest';
import { parseStudioQueryParams } from '../studio-presets';

describe('parseStudioQueryParams', () => {
  it('lê e valida dimensões e material válidos com arredondamento em passos de 0.5 cm', () => {
    const parsed = parseStudioQueryParams({
      w: '12.3',
      d: '9',
      h: '6.5',
      mat: 'kraft',
      edit: 'item-abc',
    });

    expect(parsed.initialPreset).toEqual({
      widthCm: 12.5,
      depthCm: 9,
      heightCm: 6.5,
      materialCode: 'kraft',
    });
    expect(parsed.editCartItemId).toBe('item-abc');
  });

  it('aplica clamp nos limites físicos e ignora valores inválidos', () => {
    const clamped = parseStudioQueryParams({
      w: '1',
      d: '120',
      h: '99',
    });

    expect(clamped.initialPreset).toEqual({
      widthCm: 4,
      depthCm: 60,
      heightCm: 40,
      materialCode: undefined,
    });

    const invalid = parseStudioQueryParams({
      w: 'abc',
      d: '-5',
    });
    expect(invalid.initialPreset).toEqual({});
    expect(invalid.editCartItemId).toBeNull();
  });
});
