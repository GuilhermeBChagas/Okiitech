import { describe, expect, it } from 'vitest';
import { parseSvgToNormalizedPaths } from '../svg-parser';

describe('SVG direct vector parser', () => {
  it('extrai path com curvas Bézier, polygon e circle preservando aspect e normalização', () => {
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100">
        <rect width="200" height="100" fill="#fff"/>
        <path d="M10 10 L90 10 Q100 50 90 90 L10 90 Z" fill="#000"/>
        <circle cx="150" cy="50" r="30" fill="#000"/>
      </svg>
    `;

    const res = parseSvgToNormalizedPaths(svg);
    expect(res.paths.length).toBe(2);
    expect(res.aspect).toBeGreaterThan(1.4);
    expect(res.segCount).toBeGreaterThan(20);
    expect(res.isHighComplexity).toBe(false);

    for (const loop of res.paths) {
      for (const [x, y] of loop) {
        expect(x).toBeGreaterThanOrEqual(-0.501);
        expect(x).toBeLessThanOrEqual(0.501);
        expect(y).toBeGreaterThanOrEqual(-0.501);
        expect(y).toBeLessThanOrEqual(0.501);
      }
    }
  });

  it('discretiza arcos elípticos reais (A) e aplica transform="translate(...)"', () => {
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
        <path d="M 50 100 A 50 50 0 1 1 150 100 A 50 50 0 1 1 50 100 Z" transform="translate(20, 10)" />
      </svg>
    `;

    const res = parseSvgToNormalizedPaths(svg);
    expect(res.paths).toHaveLength(1);
    expect(res.paths[0]!.length).toBeGreaterThanOrEqual(16);
    expect(res.aspect).toBeCloseTo(1, 1);
  });
});
