import { describe, expect, it } from 'vitest';
import {
  cleanPolyline,
  computeBoundingBox,
  deduplicateOpenSegments,
  rotatePolylines90CCW,
  subdivideDashedLine,
} from '../geometry';

describe('CAD geometry helpers', () => {
  it('remove vértices duplicados e fecha polilinha sem redundância', () => {
    const poly = cleanPolyline(
      [
        [0, 0],
        [0, 0],
        [10, 0],
        [10, 10],
        [0, 10],
        [0, 0],
      ],
      true,
    );
    expect(poly.closed).toBe(true);
    expect(poly.points).toHaveLength(4);
  });

  it('deduplica segmentos invertidos e degenerados', () => {
    const deduped = deduplicateOpenSegments([
      [0, 0, 10, 0],
      [10, 0, 0, 0],
      [5, 5, 5, 5],
      [0, 0, 0, 10],
    ]);
    expect(deduped).toHaveLength(2);
  });

  it('subdivide linha tracejada de forma simétrica dentro dos limites', () => {
    const segs = subdivideDashedLine([0, 0], [23, 0], 3, 2);
    expect(segs.length).toBeGreaterThanOrEqual(4);
    for (const [x1, , x2] of segs) {
      expect(x2 - x1).toBeCloseTo(3, 2);
      expect(x1).toBeGreaterThanOrEqual(0);
      expect(x2).toBeLessThanOrEqual(23);
    }
  });

  it('rotaciona polilinhas 90 graus anti-horário invertendo largura e altura', () => {
    const rotated = rotatePolylines90CCW([
      {
        closed: true,
        points: [
          [0, 0],
          [100, 0],
          [100, 40],
          [0, 40],
        ],
      },
    ]);
    const box = computeBoundingBox(rotated);
    expect(box.width).toBeCloseTo(40, 3);
    expect(box.height).toBeCloseTo(100, 3);
  });
});
