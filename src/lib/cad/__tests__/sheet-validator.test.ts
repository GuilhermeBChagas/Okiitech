import { describe, expect, it } from 'vitest';
import { DEFAULT_SHEET_SETTINGS } from '@/config/app';
import { fitAndNormalizeToSheet } from '../sheet-validator';
import type { Polyline2D } from '../types';

function makeRect(w: number, h: number): Polyline2D {
  return {
    closed: true,
    points: [
      [10, 20],
      [10 + w, 20],
      [10 + w, 20 + h],
      [10, 20 + h],
    ],
  };
}

describe('sheet-validator (660x960 mm / 640x940 mm útil)', () => {
  it('normaliza origem para (0,0) sem rotacionar quando cabe em 0 graus', () => {
    const res = fitAndNormalizeToSheet({
      cut: [makeRect(300, 400)],
      crease: [],
      engrave: [],
      cadType: 'fold',
      sheet: DEFAULT_SHEET_SETTINGS,
    });

    expect(res.fitsSheet).toBe(true);
    expect(res.wasRotated90).toBe(false);
    expect(res.boundingBox.minX).toBeCloseTo(0, 3);
    expect(res.boundingBox.minY).toBeCloseTo(0, 3);
  });

  it('rotaciona automaticamente 90 graus quando excede 640mm na largura mas cabe em 940mm', () => {
    const res = fitAndNormalizeToSheet({
      cut: [makeRect(800, 500)],
      crease: [],
      engrave: [],
      cadType: 'fold',
      sheet: DEFAULT_SHEET_SETTINGS,
    });

    expect(res.fitsSheet).toBe(true);
    expect(res.wasRotated90).toBe(true);
    expect(res.boundingBox.width).toBeCloseTo(500, 3);
    expect(res.boundingBox.height).toBeCloseTo(800, 3);
    expect(res.boundingBox.minX).toBeCloseTo(0, 3);
    expect(res.boundingBox.minY).toBeCloseTo(0, 3);
  });

  it('bloqueia quando excede a área útil mesmo rotacionado', () => {
    const res = fitAndNormalizeToSheet({
      cut: [makeRect(700, 960)],
      crease: [],
      engrave: [],
      cadType: 'fold',
      sheet: DEFAULT_SHEET_SETTINGS,
    });

    expect(res.fitsSheet).toBe(false);
    expect(res.issues.some((i) => i.code === 'EXCEEDS_SHEET_BOUNDS')).toBe(true);
  });
});
