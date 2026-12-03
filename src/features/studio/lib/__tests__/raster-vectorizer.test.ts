import { describe, expect, it } from 'vitest';
import { vectorizeRgbaPixels } from '../raster-vectorizer';

function createTestImageRgba(
  w: number,
  h: number,
  paint: (x: number, y: number) => readonly [number, number, number, number],
): Uint8ClampedArray {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [r, g, b, a] = paint(x, y);
      const i = (y * w + x) * 4;
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = a;
    }
  }
  return data;
}

describe('Raster Vectorizer (Smart, P&B e Brasão/Cor)', () => {
  it('vetoriza logo simples em modo P&B gerando loops fechados normalizados', () => {
    const rgba = createTestImageRgba(64, 64, (x, y) =>
      x >= 16 && x <= 48 && y >= 16 && y <= 48 ? [10, 10, 10, 255] : [255, 255, 255, 255],
    );

    const res = vectorizeRgbaPixels(rgba, 64, 64, {
      mode: 'bw',
      threshold: 160,
      smoothEps: 1.0,
      invert: false,
    });

    expect(res.paths.length).toBe(1);
    expect(res.aspect).toBeCloseTo(1, 1);
    expect(res.isHighComplexity).toBe(false);
  });

  it('separa camadas cromáticas no modo Brasão/Cor (preto + dourado sobre fundo branco)', () => {
    const rgba = createTestImageRgba(80, 80, (x, y) => {
      if (x >= 12 && x <= 34 && y >= 15 && y <= 65) return [20, 20, 20, 255];
      if (x >= 44 && x <= 68 && y >= 15 && y <= 65) return [205, 140, 25, 255];
      return [255, 255, 255, 255];
    });

    const res = vectorizeRgbaPixels(rgba, 80, 80, {
      mode: 'color',
      threshold: 160,
      smoothEps: 1.0,
      invert: false,
    });

    expect(res.paths.length).toBeGreaterThanOrEqual(2);
    expect(res.segCount).toBeGreaterThanOrEqual(8);
  });

  it('preserva degradê amarelo brilhante sobre fundo branco + recorte interno no modo smart', () => {
    const rgba = createTestImageRgba(100, 60, (x, y) => {
      // Recorte interno branco no meio do retângulo
      if (x >= 42 && x <= 58 && y >= 22 && y <= 38) return [255, 255, 255, 255];
      if (x >= 10 && x <= 90 && y >= 10 && y <= 50) {
        // Degradê de roxo escuro até amarelo claro brilhante
        const t = (x - 10) / 80;
        return [Math.round(90 + t * 165), Math.round(20 + t * 195), Math.round(140 - t * 110), 255];
      }
      return [255, 255, 255, 255];
    });

    const res = vectorizeRgbaPixels(rgba, 100, 60, {
      mode: 'smart',
      threshold: 160,
      smoothEps: 1.0,
      invert: false,
    });

    expect(res.paths.length).toBe(2);
    // Aspect ~80/40 = 2.0 (garante que o lado amarelo não foi mordido)
    expect(res.aspect).toBeGreaterThan(1.75);
  });

  it('usa canal alpha em PNG transparente preservando amarelo-claro e removendo micro-ruído (despeckle)', () => {
    const rgba = createTestImageRgba(120, 120, (x, y) => {
      // Forma principal amarelo-claro
      if (x >= 20 && x <= 100 && y >= 20 && y <= 100) return [250, 235, 130, 255];
      // Micro-artefato 2x2 pixels isolado
      if (x >= 5 && x <= 6 && y >= 5 && y <= 6) return [40, 40, 40, 255];
      return [255, 255, 255, 0];
    });

    const res = vectorizeRgbaPixels(rgba, 120, 120, {
      mode: 'smart',
      threshold: 160,
      smoothEps: 1.0,
      invert: false,
    });

    expect(res.paths.length).toBe(1);
    expect(res.aspect).toBeCloseTo(1, 1);
  });
});
