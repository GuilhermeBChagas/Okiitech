import type { Point2D } from '@/lib/cad/types';

export type VectorizeMode = 'smart' | 'bw' | 'color';

export interface VectorizeOptions {
  mode: VectorizeMode;
  threshold: number;
  smoothEps: number;
  invert: boolean;
  colorSensitivity?: number;
  maxDim?: number;
  maxSegments?: number;
}

export interface VectorizeResult {
  paths: Point2D[][];
  aspect: number;
  segCount: number;
  isHighComplexity: boolean;
}

const DEFAULT_MAX_DIM = 1200;
const DEFAULT_MAX_SEGMENTS = 14000;

const MS_TABLE: Record<number, readonly [number, number][]> = {
  0: [],
  15: [],
  1: [[3, 2]],
  2: [[2, 1]],
  3: [[3, 1]],
  4: [[0, 1]],
  5: [
    [3, 0],
    [2, 1],
  ],
  6: [[0, 2]],
  7: [[3, 0]],
  8: [[0, 3]],
  9: [[0, 2]],
  10: [
    [0, 1],
    [3, 2],
  ],
  11: [[0, 1]],
  12: [[1, 3]],
  13: [[1, 2]],
  14: [[2, 3]],
};

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, v));
}

function dpSimplify(pts: readonly Point2D[], eps: number): Point2D[] {
  if (pts.length <= 3) return [...pts];
  const first = pts[0]!;
  const last = pts[pts.length - 1]!;
  const dx = last[0] - first[0];
  const dy = last[1] - first[1];
  const lenSq = dx * dx + dy * dy;

  let maxDist = 0;
  let maxIdx = 0;

  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i]!;
    let dist: number;
    if (lenSq === 0) {
      dist = Math.hypot(p[0] - first[0], p[1] - first[1]);
    } else {
      const t = Math.max(0, Math.min(1, ((p[0] - first[0]) * dx + (p[1] - first[1]) * dy) / lenSq));
      dist = Math.hypot(p[0] - (first[0] + t * dx), p[1] - (first[1] + t * dy));
    }
    if (dist > maxDist) {
      maxDist = dist;
      maxIdx = i;
    }
  }

  if (maxDist > eps) {
    const left = dpSimplify(pts.slice(0, maxIdx + 1), eps);
    const right = dpSimplify(pts.slice(maxIdx), eps);
    return left.slice(0, -1).concat(right);
  }

  return [first, last];
}

function simplifyClosedLoop(pts: readonly Point2D[], eps: number): Point2D[] {
  if (pts.length <= 4) return [...pts];
  const mid = Math.floor(pts.length / 2);
  const s1 = dpSimplify(pts.slice(0, mid + 1), eps);
  const s2 = dpSimplify(pts.slice(mid), eps);
  return s1.slice(0, -1).concat(s2);
}

function polygonArea(pts: readonly Point2D[]): number {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % pts.length]!;
    area += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(area) * 0.5;
}

/**
 * Suavização Chaikin conservadora para loops fechados:
 * suaviza apenas degraus curtos de pixel preservando quinas vivas de letras e engrenagens.
 */
function chaikinSmoothClosed(pts: readonly Point2D[], cornerCosThreshold = -0.25): Point2D[] {
  const n = pts.length;
  if (n < 4) return [...pts];
  const out: Point2D[] = [];

  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n]!;
    const curr = pts[i]!;
    const next = pts[(i + 1) % n]!;

    const v1x = curr[0] - prev[0];
    const v1y = curr[1] - prev[1];
    const v2x = next[0] - curr[0];
    const v2y = next[1] - curr[1];
    const len1 = Math.hypot(v1x, v1y);
    const len2 = Math.hypot(v2x, v2y);

    if (len1 <= 1e-5 || len2 <= 1e-5) {
      out.push(curr);
      continue;
    }

    const cosAngle = (v1x * v2x + v1y * v2y) / (len1 * len2);
    const isSharpCorner = cosAngle < cornerCosThreshold;
    const isLongSpan = Math.min(len1, len2) > 2.6;

    if (isSharpCorner || isLongSpan) {
      out.push(curr);
      continue;
    }

    out.push(
      [prev[0] * 0.25 + curr[0] * 0.75, prev[1] * 0.25 + curr[1] * 0.75],
      [curr[0] * 0.75 + next[0] * 0.25, curr[1] * 0.75 + next[1] * 0.25],
    );
  }

  return out;
}

function edgePtScalar(
  x: number,
  y: number,
  edge: number,
  tl: number,
  tr: number,
  br: number,
  bl: number,
  level: number,
): Point2D {
  const interp = (a: number, b: number) => {
    const diff = b - a;
    if (Math.abs(diff) < 1e-4) return 0.5;
    return Math.max(0.08, Math.min(0.92, (level - a) / diff));
  };

  if (edge === 0) return [x + interp(tl, tr), y];
  if (edge === 1) return [x + 1, y + interp(tr, br)];
  if (edge === 2) return [x + interp(bl, br), y + 1];
  return [x, y + interp(tl, bl)];
}

function chainAndSmoothSegments(segs: [Point2D, Point2D][], smoothEps: number): Point2D[][] {
  if (segs.length === 0) return [];

  const adj = new Map<string, number[]>();
  const key = (p: Point2D) => `${Math.round(p[0] * 1000)},${Math.round(p[1] * 1000)}`;

  segs.forEach((s, idx) => {
    const k1 = key(s[0]);
    const k2 = key(s[1]);
    let l1 = adj.get(k1);
    if (!l1) {
      l1 = [];
      adj.set(k1, l1);
    }
    l1.push(idx);

    let l2 = adj.get(k2);
    if (!l2) {
      l2 = [];
      adj.set(k2, l2);
    }
    l2.push(idx);
  });

  const used = new Uint8Array(segs.length);
  const loops: Point2D[][] = [];
  const effectiveEps = Math.max(0.22, smoothEps * 0.45);

  const findNextUnused = (pt: Point2D): number => {
    const candidates = adj.get(key(pt)) ?? [];
    for (const cand of candidates) {
      if (!used[cand]) return cand;
    }
    return -1;
  };

  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const firstSeg = segs[i]!;
    const forward: Point2D[] = [firstSeg[0], firstSeg[1]];
    let currFwd = firstSeg[1];

    while (true) {
      const nextIdx = findNextUnused(currFwd);
      if (nextIdx === -1) break;
      used[nextIdx] = 1;
      const [a, b] = segs[nextIdx]!;
      currFwd = key(a) === key(currFwd) ? b : a;
      forward.push(currFwd);
    }

    // Se o arco não fechou na ponta inicial, estende também para trás a partir de firstSeg[0]
    let poly = forward;
    if (key(forward[0]!) !== key(forward[forward.length - 1]!)) {
      const backward: Point2D[] = [];
      let currBack = firstSeg[0];
      while (true) {
        const prevIdx = findNextUnused(currBack);
        if (prevIdx === -1) break;
        used[prevIdx] = 1;
        const [a, b] = segs[prevIdx]!;
        currBack = key(a) === key(currBack) ? b : a;
        backward.push(currBack);
      }
      if (backward.length > 0) {
        poly = backward.reverse().concat(forward);
      }
    }

    if (poly.length >= 2 && key(poly[0]!) === key(poly[poly.length - 1]!)) {
      poly = poly.slice(0, -1);
    }

    if (poly.length >= 4) {
      const smoothed = chaikinSmoothClosed(poly);
      const simp = simplifyClosedLoop(smoothed, effectiveEps);
      if (simp.length >= 3) {
        loops.push(simp);
      }
    }
  }

  return loops;
}

function getSaddleSegments(
  code: number,
  tl: number,
  tr: number,
  br: number,
  bl: number,
  level: number,
): readonly [number, number][] {
  if (code === 5) {
    const center = (tl + tr + br + bl) * 0.25;
    return center >= level
      ? [
          [0, 3],
          [1, 2],
        ]
      : [
          [0, 1],
          [2, 3],
        ];
  }
  if (code === 10) {
    const center = (tl + tr + br + bl) * 0.25;
    return center >= level
      ? [
          [0, 1],
          [2, 3],
        ]
      : [
          [0, 3],
          [1, 2],
        ];
  }
  return MS_TABLE[code] ?? [];
}

function extractSubpixelLoopsFromField(
  field: Float32Array,
  gw: number,
  gh: number,
  level: number,
  smoothEps: number,
): Point2D[][] {
  const segs: [Point2D, Point2D][] = [];
  for (let y = 0; y < gh - 1; y++) {
    for (let x = 0; x < gw - 1; x++) {
      const tl = field[y * gw + x]!;
      const tr = field[y * gw + x + 1]!;
      const br = field[(y + 1) * gw + x + 1]!;
      const bl = field[(y + 1) * gw + x]!;

      const code =
        ((tl >= level ? 1 : 0) << 3) |
        ((tr >= level ? 1 : 0) << 2) |
        ((br >= level ? 1 : 0) << 1) |
        (bl >= level ? 1 : 0);

      const entries =
        code === 5 || code === 10
          ? getSaddleSegments(code, tl, tr, br, bl, level)
          : (MS_TABLE[code] ?? []);
      if (entries.length === 0) continue;

      for (const [e1, e2] of entries) {
        segs.push([
          edgePtScalar(x, y, e1, tl, tr, br, bl, level),
          edgePtScalar(x, y, e2, tl, tr, br, bl, level),
        ]);
      }
    }
  }

  return chainAndSmoothSegments(segs, smoothEps);
}

function hasBorderTransparency(rgba: Uint8ClampedArray, width: number, height: number): boolean {
  let transparentCount = 0;
  let total = 0;
  const check = (x: number, y: number) => {
    total++;
    if ((rgba[(y * width + x) * 4 + 3] ?? 255) < 128) {
      transparentCount++;
    }
  };

  for (let x = 0; x < width; x += Math.max(1, Math.floor(width / 24))) {
    check(x, 0);
    check(x, height - 1);
  }
  for (let y = 0; y < height; y += Math.max(1, Math.floor(height / 24))) {
    check(0, y);
    check(width - 1, y);
  }

  return total > 0 && transparentCount / total >= 0.15;
}

function estimateBorderBackground(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): readonly [number, number, number] {
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let count = 0;

  const samplePixel = (x: number, y: number) => {
    const idx = (y * width + x) * 4;
    if ((rgba[idx + 3] ?? 255) < 30) return;
    rSum += rgba[idx] ?? 255;
    gSum += rgba[idx + 1] ?? 255;
    bSum += rgba[idx + 2] ?? 255;
    count++;
  };

  for (let x = 0; x < width; x += Math.max(1, Math.floor(width / 24))) {
    samplePixel(x, 0);
    samplePixel(x, height - 1);
  }
  for (let y = 0; y < height; y += Math.max(1, Math.floor(height / 24))) {
    samplePixel(0, y);
    samplePixel(width - 1, y);
  }

  if (count === 0) return [255, 255, 255];
  return [rSum / count, gSum / count, bSum / count];
}

/**
 * Isola apenas o fundo externo conectado às bordas da imagem via BFS 4-vizinhos,
 * preservando regiões internas escuras (como escudos e sombras de brasões).
 */
function buildExternalBackgroundMask(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  tol: number,
): Uint8Array {
  const total = width * height;
  const mask = new Uint8Array(total);
  const queue = new Int32Array(total);
  const [bgR, bgG, bgB] = estimateBorderBackground(rgba, width, height);
  const tolSq = tol * tol;
  const stepTolSq = 28 * 28;
  let head = 0;
  let tail = 0;

  const trySeed = (p: number) => {
    if (mask[p]) return;
    const i = p * 4;
    const alpha = rgba[i + 3] ?? 255;
    if (alpha < 35) {
      mask[p] = 1;
      queue[tail++] = p;
      return;
    }
    const dr = (rgba[i] ?? 0) - bgR;
    const dg = (rgba[i + 1] ?? 0) - bgG;
    const db = (rgba[i + 2] ?? 0) - bgB;
    if (dr * dr + dg * dg + db * db <= tolSq) {
      mask[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < width; x++) {
    trySeed(x);
    if (height > 1) trySeed((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y++) {
    trySeed(y * width);
    if (width > 1) trySeed(y * width + (width - 1));
  }

  while (head < tail) {
    const p = queue[head++]!;
    const px = p % width;
    const py = (p - px) / width;
    const pi = p * 4;
    const pr = rgba[pi] ?? 0;
    const pg = rgba[pi + 1] ?? 0;
    const pb = rgba[pi + 2] ?? 0;

    const visit = (np: number) => {
      if (mask[np]) return;
      const ni = np * 4;
      const nAlpha = rgba[ni + 3] ?? 255;
      if (nAlpha < 35) {
        mask[np] = 1;
        queue[tail++] = np;
        return;
      }
      const nr = rgba[ni] ?? 0;
      const ng = rgba[ni + 1] ?? 0;
      const nb = rgba[ni + 2] ?? 0;
      const dBgSq = (nr - bgR) ** 2 + (ng - bgG) ** 2 + (nb - bgB) ** 2;
      if (dBgSq > tolSq) return;
      const dStepSq = (nr - pr) ** 2 + (ng - pg) ** 2 + (nb - pb) ** 2;
      if (dStepSq <= stepTolSq) {
        mask[np] = 1;
        queue[tail++] = np;
      }
    };

    if (px > 0) visit(p - 1);
    if (px < width - 1) visit(p + 1);
    if (py > 0) visit(p - width);
    if (py < height - 1) visit(p + width);
  }

  return mask;
}

function buildIntegralImage(data: Float32Array, width: number, height: number): Float64Array {
  const iw = width + 1;
  const integral = new Float64Array(iw * (height + 1));
  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    const srcRow = y * width;
    const dstRow = (y + 1) * iw;
    const prevRow = y * iw;
    for (let x = 0; x < width; x++) {
      rowSum += data[srcRow + x]!;
      integral[dstRow + x + 1] = integral[prevRow + x + 1]! + rowSum;
    }
  }
  return integral;
}

function queryBoxMean(
  integral: Float64Array,
  width: number,
  height: number,
  cx: number,
  cy: number,
  radius: number,
): number {
  const x0 = Math.max(0, cx - radius);
  const y0 = Math.max(0, cy - radius);
  const x1 = Math.min(width - 1, cx + radius);
  const y1 = Math.min(height - 1, cy + radius);
  const iw = width + 1;
  const sum =
    integral[(y1 + 1) * iw + (x1 + 1)]! -
    integral[y0 * iw + (x1 + 1)]! -
    integral[(y1 + 1) * iw + x0]! +
    integral[y0 * iw + x0]!;
  const area = (x1 - x0 + 1) * (y1 - y0 + 1);
  return sum / Math.max(1, area);
}

function computeSharpenedLuminance(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): Float32Array {
  const total = width * height;
  const lum = new Float32Array(total);
  for (let p = 0; p < total; p++) {
    const i = p * 4;
    lum[p] = 0.299 * (rgba[i] ?? 0) + 0.587 * (rgba[i + 1] ?? 0) + 0.114 * (rgba[i + 2] ?? 0);
  }
  const integral = buildIntegralImage(lum, width, height);
  const sharp = new Float32Array(total);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      const blur = queryBoxMean(integral, width, height, x, y, 1);
      sharp[p] = clampByte(lum[p]! + 0.55 * (lum[p]! - blur));
    }
  }
  return sharp;
}

function smoothScalarField3x3(field: Float32Array, gw: number, gh: number): Float32Array {
  const out = new Float32Array(gw * gh);
  for (let y = 1; y < gh - 1; y++) {
    for (let x = 1; x < gw - 1; x++) {
      const idx = y * gw + x;
      const sum =
        field[idx - gw - 1]! +
        field[idx - gw]! * 2 +
        field[idx - gw + 1]! +
        field[idx - 1]! * 2 +
        field[idx]! * 4 +
        field[idx + 1]! * 2 +
        field[idx + gw - 1]! +
        field[idx + gw]! * 2 +
        field[idx + gw + 1]!;
      out[idx] = sum / 16;
    }
  }
  return out;
}

export interface RasterImageRecommendation {
  mode: VectorizeMode;
  reason: string;
  hasDarkBackground: boolean;
  suggestAiClean: boolean;
}

/**
 * Analisa pixels RGBA e recomenda automaticamente a melhor leitura para laser,
 * explicando o motivo de forma clara ao cliente.
 */
export function analyzeRasterPixels(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): RasterImageRecommendation {
  if (hasBorderTransparency(rgba, width, height)) {
    return {
      mode: 'smart',
      reason: 'Fundo transparente detectado — leitura automática recomendada.',
      hasDarkBackground: false,
      suggestAiClean: false,
    };
  }

  const [bgR, bgG, bgB] = estimateBorderBackground(rgba, width, height);
  const borderLum = 0.299 * bgR + 0.587 * bgG + 0.114 * bgB;
  const hasDarkBackground = borderLum < 70;

  const step = Math.max(1, Math.floor(Math.min(width, height) / 48));
  let sampled = 0;
  let chromaticCount = 0;
  let highContrastDarkCount = 0;
  let highContrastLightCount = 0;

  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const i = (y * width + x) * 4;
      if ((rgba[i + 3] ?? 255) < 40) continue;
      const r = rgba[i] ?? 0;
      const g = rgba[i + 1] ?? 0;
      const b = rgba[i + 2] ?? 0;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const chroma = Math.max(r, g, b) - Math.min(r, g, b);
      sampled++;
      if (chroma >= 35) chromaticCount++;
      if (lum < 75) highContrastDarkCount++;
      if (lum > 180) highContrastLightCount++;
    }
  }

  if (sampled === 0) {
    return {
      mode: 'smart',
      reason: 'Leitura automática equilibrada para esta arte.',
      hasDarkBackground: false,
      suggestAiClean: false,
    };
  }

  const chromaRatio = chromaticCount / sampled;
  const hasMixedPolarity =
    highContrastDarkCount / sampled >= 0.08 && highContrastLightCount / sampled >= 0.08;

  if (
    (hasDarkBackground && (chromaRatio >= 0.08 || hasMixedPolarity)) ||
    (chromaRatio >= 0.18 && hasMixedPolarity)
  ) {
    return {
      mode: 'color',
      reason: 'Cores e relevos detectados — modo Brasão 3D recomendado.',
      hasDarkBackground,
      suggestAiClean: chromaRatio >= 0.22 || hasDarkBackground,
    };
  }

  if (chromaRatio < 0.06 && hasMixedPolarity) {
    return {
      mode: 'bw',
      reason: 'Logo em alto contraste detectada — modo P&B recomendado.',
      hasDarkBackground,
      suggestAiClean: false,
    };
  }

  return {
    mode: 'smart',
    reason: 'Leitura automática equilibrada para esta arte.',
    hasDarkBackground,
    suggestAiClean: false,
  };
}

/**
 * Sugere o modo ideal de leitura raster com base nas características da imagem:
 * - `'color'` para brasões/bordados 3D multicoloridos ou em fundo escuro.
 * - `'bw'` para logos monocromáticas de alto contraste.
 * - `'smart'` para PNG transparente ou logos em fundo uniforme.
 */
export function detectRecommendedVectorizeMode(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): VectorizeMode {
  return analyzeRasterPixels(rgba, width, height).mode;
}

/**
 * Analisa um `HTMLImageElement` em baixa resolução (96px) retornando recomendação completa.
 */
export function analyzeImageElement(img: HTMLImageElement): RasterImageRecommendation {
  if (typeof document === 'undefined') {
    return {
      mode: 'smart',
      reason: 'Leitura automática equilibrada para esta arte.',
      hasDarkBackground: false,
      suggestAiClean: false,
    };
  }
  const maxDim = 96;
  const scale = Math.min(maxDim / Math.max(1, img.width), maxDim / Math.max(1, img.height), 1);
  const w = Math.max(16, Math.round(img.width * scale));
  const h = Math.max(16, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      mode: 'smart',
      reason: 'Leitura automática equilibrada para esta arte.',
      hasDarkBackground: false,
      suggestAiClean: false,
    };
  }
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h);
  return analyzeRasterPixels(data.data, w, h);
}

/**
 * Analisa um `HTMLImageElement` em baixa resolução (96px) para sugerir o modo inicial de leitura.
 */
export function detectRecommendedModeFromImage(img: HTMLImageElement): VectorizeMode {
  return analyzeImageElement(img).mode;
}

/**
 * Vetoriza um buffer RGBA em polilinhas fechadas normalizadas `[-0.5 .. 0.5]`.
 * - `smart`: Alpha (PNG transparente) ou Distância Cromática do Fundo (preserva degradês claros).
 * - `bw`: Limiar de luminância P&B com leve realce de nitidez.
 * - `color`: Modo Brasão / Bordado 3D com flood-fill de fundo externo e contraste adaptativo local.
 */
export function vectorizeRgbaPixels(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  options: VectorizeOptions,
): VectorizeResult {
  const gw = width + 2;
  const gh = height + 2;
  let rawLoops: Point2D[][] = [];

  if (options.mode === 'smart') {
    const rawField = new Float32Array(gw * gh);
    const useAlpha = hasBorderTransparency(rgba, width, height);
    let level = 128;

    if (useAlpha) {
      level = Math.max(20, Math.min(235, 255 - options.threshold));
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const alpha = rgba[(y * width + x) * 4 + 3] ?? 255;
          rawField[(y + 1) * gw + (x + 1)] = options.invert ? 255 - alpha : alpha;
        }
      }
    } else {
      const [bgR, bgG, bgB] = estimateBorderBackground(rgba, width, height);
      level = Math.max(12, Math.min(180, (255 - options.threshold) * 0.55));
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4;
          const alpha = rgba[i + 3] ?? 255;
          if (alpha < 30) continue;
          const r = rgba[i] ?? 0;
          const g = rgba[i + 1] ?? 0;
          const b = rgba[i + 2] ?? 0;
          const dEuclid = Math.hypot(r - bgR, g - bgG, b - bgB) / 1.732;
          const dMaxChan = Math.max(Math.abs(r - bgR), Math.abs(g - bgG), Math.abs(b - bgB));
          const rawScore = Math.min(255, Math.max(dEuclid, dMaxChan * 0.85));
          rawField[(y + 1) * gw + (x + 1)] = options.invert ? 255 - rawScore : rawScore;
        }
      }
    }

    const smoothedField = smoothScalarField3x3(rawField, gw, gh);
    rawLoops.push(
      ...extractSubpixelLoopsFromField(smoothedField, gw, gh, level, options.smoothEps),
    );
  } else if (options.mode === 'bw') {
    const sharpLum = computeSharpenedLuminance(rgba, width, height);
    const field = new Float32Array(gw * gh);
    const level = 255 - options.threshold;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const p = y * width + x;
        const alpha = rgba[p * 4 + 3] ?? 255;
        if (alpha < 40) continue;
        const lum = sharpLum[p] ?? 255;
        field[(y + 1) * gw + (x + 1)] = options.invert ? lum : 255 - lum;
      }
    }
    rawLoops.push(...extractSubpixelLoopsFromField(field, gw, gh, level, options.smoothEps));
  } else {
    const tol = options.colorSensitivity ?? 44;
    const [bgR, bgG, bgB] = estimateBorderBackground(rgba, width, height);
    const borderLum = 0.299 * bgR + 0.587 * bgG + 0.114 * bgB;
    const bgMask = buildExternalBackgroundMask(rgba, width, height, tol);
    const sharpLum = computeSharpenedLuminance(rgba, width, height);
    const integral = buildIntegralImage(sharpLum, width, height);
    const radius = Math.max(8, Math.round(Math.min(width, height) * 0.02));

    let innerLumSum = 0;
    let innerCount = 0;
    for (let p = 0; p < width * height; p++) {
      if (bgMask[p] === 0 && (rgba[p * 4 + 3] ?? 255) >= 40) {
        innerLumSum += sharpLum[p]!;
        innerCount++;
      }
    }
    const meanInnerLum = innerCount > 0 ? innerLumSum / innerCount : 128;

    const rawField = new Float32Array(gw * gh);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const p = y * width + x;
        if (bgMask[p]) continue;
        const i = p * 4;
        const alpha = rgba[i + 3] ?? 255;
        if (alpha < 40) continue;

        const r = rgba[i] ?? 0;
        const g = rgba[i + 1] ?? 0;
        const b = rgba[i + 2] ?? 0;
        const sLum = sharpLum[p]!;
        const localMean = queryBoxMean(integral, width, height, x, y, radius);

        let score: number;
        if (borderLum >= 128) {
          // Fundo externo claro: preserva formas escuras/saturadas e detalhes internos contrastantes
          const dBg = Math.hypot(r - bgR, g - bgG, b - bgB) / 1.732;
          const dMax = Math.max(Math.abs(r - bgR), Math.abs(g - bgG), Math.abs(b - bgB));
          const bgContrast = Math.max(dBg, dMax * 0.85);
          const localDetail = Math.abs(sLum - localMean) * 2.1;
          score = clampByte(Math.max(bgContrast, localDetail));
        } else if (meanInnerLum < 128) {
          // Brasão com fundo externo escuro e interior escuro (ex.: escudo azul + dourado/branco)
          const localBoost = Math.max(0, (sLum - localMean) * 2.2 + 95);
          score = clampByte(sLum * 0.55 + localBoost * 0.45);
        } else {
          // Brasão em fundo externo escuro mas com miolo claro e traços escuros/coloridos
          const darkness = 255 - sLum;
          const localBoost = Math.max(0, (localMean - sLum) * 2.2 + 75);
          const chromaBoost = (Math.max(r, g, b) - Math.min(r, g, b)) * 0.85;
          score = clampByte(Math.max(darkness, chromaBoost) * 0.65 + localBoost * 0.35);
        }

        rawField[(y + 1) * gw + (x + 1)] = options.invert ? 255 - score : score;
      }
    }

    const level = Math.max(25, Math.min(230, 255 - options.threshold * 0.85));
    const smoothedField = smoothScalarField3x3(rawField, gw, gh);
    rawLoops.push(
      ...extractSubpixelLoopsFromField(smoothedField, gw, gh, level, options.smoothEps),
    );
  }

  if (rawLoops.length === 0) {
    return { paths: [], aspect: 1, segCount: 0, isHighComplexity: false };
  }

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const loop of rawLoops) {
    for (const [x, y] of loop) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }

  const rawBw = Math.max(1, maxX - minX);
  const rawBh = Math.max(1, maxY - minY);

  // Despeckle calibrado: remove artefatos 2×2–3×3 px preservando micro-letras e miolos
  const minArea = Math.max(5.5, rawBw * rawBh * 0.000018);
  const filteredLoops = rawLoops.filter((loop) => polygonArea(loop) >= minArea);
  if (filteredLoops.length > 0) {
    rawLoops = filteredLoops;
    minX = Number.POSITIVE_INFINITY;
    minY = Number.POSITIVE_INFINITY;
    maxX = Number.NEGATIVE_INFINITY;
    maxY = Number.NEGATIVE_INFINITY;
    for (const loop of rawLoops) {
      for (const [x, y] of loop) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  const maxSegments = options.maxSegments ?? DEFAULT_MAX_SEGMENTS;
  let currentSegCount = rawLoops.reduce((acc, loop) => acc + Math.max(0, loop.length - 1), 0);

  if (currentSegCount > maxSegments) {
    const epsSteps = [0.7, 1.0, 1.4, 2.0, 2.8, 3.8, 5.5];
    for (const eps of epsSteps) {
      if (currentSegCount <= maxSegments) break;
      const reduced: Point2D[][] = [];
      let nextCount = 0;
      for (const loop of rawLoops) {
        const simp = simplifyClosedLoop(loop, eps);
        if (simp.length >= 3) {
          reduced.push(simp);
          nextCount += Math.max(0, simp.length - 1);
        }
      }
      if (reduced.length > 0) {
        rawLoops = reduced;
        currentSegCount = nextCount;
      }
    }

    if (currentSegCount > maxSegments) {
      const sorted = [...rawLoops].sort((a, b) => polygonArea(b) - polygonArea(a));
      const kept: Point2D[][] = [];
      let acc = 0;
      for (const loop of sorted) {
        const segs = Math.max(0, loop.length - 1);
        if (kept.length === 0 || acc + segs <= maxSegments) {
          kept.push(loop);
          acc += segs;
        }
      }
      rawLoops = kept;
      currentSegCount = acc;
    }
  }

  const bw = Math.max(1, maxX - minX);
  const bh = Math.max(1, maxY - minY);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;

  let segCount = 0;
  const paths = rawLoops.map((loop) => {
    segCount += Math.max(0, loop.length - 1);
    return loop.map(([x, y]) => [(x - cx) / bw, (y - cy) / bh] as Point2D);
  });

  return {
    paths,
    aspect: Number((bw / bh).toFixed(4)),
    segCount,
    isHighComplexity: segCount > 5500,
  };
}

/**
 * Vetoriza um `HTMLImageElement` no navegador (Canvas offscreen em alta resolução até 1200px).
 * Preserva transparência real (`alpha`) no modo `'smart'`.
 */
export function vectorizeImageElement(
  img: HTMLImageElement,
  options: VectorizeOptions,
): VectorizeResult {
  const maxDim = options.maxDim ?? DEFAULT_MAX_DIM;
  const scale = Math.min(maxDim / Math.max(1, img.width), maxDim / Math.max(1, img.height), 1);
  const iw = Math.max(16, Math.round(img.width * scale));
  const ih = Math.max(16, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = iw;
  canvas.height = ih;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { paths: [], aspect: 1, segCount: 0, isHighComplexity: false };
  }

  if (options.mode === 'bw') {
    ctx.fillStyle = options.invert ? '#000000' : '#ffffff';
    ctx.fillRect(0, 0, iw, ih);
  } else {
    ctx.clearRect(0, 0, iw, ih);
  }
  ctx.drawImage(img, 0, 0, iw, ih);

  const imageData = ctx.getImageData(0, 0, iw, ih);
  return vectorizeRgbaPixels(imageData.data, iw, ih, options);
}
