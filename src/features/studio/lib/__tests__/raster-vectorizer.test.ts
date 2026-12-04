import { describe, expect, it } from 'vitest';
import { detectRecommendedVectorizeMode, vectorizeRgbaPixels } from '../raster-vectorizer';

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

  it('preserva micro-detalhes e letras pequenas (~30 px²) sem descartar no despeckle', () => {
    const rgba = createTestImageRgba(300, 300, (x, y) => {
      // Aro externo grande (define bounding box ~260x260)
      const dist = Math.hypot(x - 150, y - 150);
      if (dist >= 120 && dist <= 130) return [20, 20, 20, 255];
      // Micro-caractere interno 6x6 px (~36 px²)
      if (x >= 147 && x <= 152 && y >= 200 && y <= 205) return [20, 20, 20, 255];
      return [255, 255, 255, 255];
    });

    const res = vectorizeRgbaPixels(rgba, 300, 300, {
      mode: 'bw',
      threshold: 160,
      smoothEps: 1.0,
      invert: false,
    });

    // Aro (2 loops: externo + interno) + micro-caractere (1 loop) = >= 3 loops
    expect(res.paths.length).toBeGreaterThanOrEqual(3);
  });

  it('isola fundo preto externo e extrai aro + detalhes dourados de brasão escuro no modo color', () => {
    const rgba = createTestImageRgba(160, 160, (x, y) => {
      const dist = Math.hypot(x - 80, y - 80);
      // Fundo preto externo
      if (dist > 70) return [0, 0, 0, 255];
      // Aro externo dourado
      if (dist >= 62 && dist <= 70) return [225, 185, 70, 255];
      // Miolo claro central (ex.: símbolo branco)
      if (dist <= 16) return [240, 240, 240, 255];
      // Escudo interno azul escuro
      return [12, 42, 95, 255];
    });

    const res = vectorizeRgbaPixels(rgba, 160, 160, {
      mode: 'color',
      threshold: 160,
      smoothEps: 1.0,
      invert: false,
    });

    expect(res.paths.length).toBeGreaterThanOrEqual(3);
    expect(res.aspect).toBeCloseTo(1, 1);
  });

  it('respeita teto máximo de segmentos (maxSegments) sem quebrar loops', () => {
    const rgba = createTestImageRgba(180, 180, (x, y) => {
      // Grade xadrez 2x2 densa para gerar muitos vértices e células de sela
      if (x >= 20 && x <= 160 && y >= 20 && y <= 160) {
        return (Math.floor(x / 6) + Math.floor(y / 6)) % 2 === 0
          ? [15, 15, 15, 255]
          : [255, 255, 255, 255];
      }
      return [255, 255, 255, 255];
    });

    const res = vectorizeRgbaPixels(rgba, 180, 180, {
      mode: 'bw',
      threshold: 140,
      smoothEps: 0.6,
      invert: false,
      maxSegments: 800,
    });

    expect(res.paths.length).toBeGreaterThan(0);
    expect(res.segCount).toBeLessThanOrEqual(800);
  });

  it('detecta modo color para brasão escuro multicolorido e smart para PNG transparente', () => {
    const crestRgba = createTestImageRgba(96, 96, (x, y) => {
      const dist = Math.hypot(x - 48, y - 48);
      if (dist > 40) return [5, 5, 5, 255];
      if (dist > 34) return [225, 185, 65, 255];
      return [12, 45, 100, 255];
    });
    expect(detectRecommendedVectorizeMode(crestRgba, 96, 96)).toBe('color');

    const pngRgba = createTestImageRgba(96, 96, (x, y) => {
      if (x >= 20 && x <= 76 && y >= 20 && y <= 76) return [30, 30, 30, 255];
      return [255, 255, 255, 0];
    });
    expect(detectRecommendedVectorizeMode(pngRgba, 96, 96)).toBe('smart');
  });
});
