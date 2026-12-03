import type { Point2D } from '@/lib/cad/types';

export type VectorizeMode = 'smart' | 'bw' | 'color';

export interface VectorizeOptions {
  mode: VectorizeMode;
  threshold: number;
  smoothEps: number;
  invert: boolean;
  colorSensitivity?: number;
}

export interface VectorizeResult {
  paths: Point2D[][];
  aspect: number;
  segCount: number;
  isHighComplexity: boolean;
}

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
 * Suavização Chaikin para loops fechados preservando quinas vivas (cantos < ~110°).
 */
function chaikinSmoothClosed(pts: readonly Point2D[], cornerCosThreshold = -0.35): Point2D[] {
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

    if (len1 > 1e-5 && len2 > 1e-5) {
      const cosAngle = (v1x * v2x + v1y * v2y) / (len1 * len2);
      if (cosAngle < cornerCosThreshold) {
        out.push(curr);
        continue;
      }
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
  const effectiveEps = Math.max(0.25, smoothEps * 0.5);

  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const firstSeg = segs[i]!;
    const poly: Point2D[] = [firstSeg[0], firstSeg[1]];
    let curr = firstSeg[1];

    while (true) {
      const candidates = adj.get(key(curr)) ?? [];
      let nextIdx = -1;
      for (const cand of candidates) {
        if (!used[cand]) {
          nextIdx = cand;
          break;
        }
      }
      if (nextIdx === -1) break;
      used[nextIdx] = 1;
      const [a, b] = segs[nextIdx]!;
      curr = key(a) === key(curr) ? b : a;
      poly.push(curr);
    }

    if (poly.length >= 6) {
      const smoothed = chaikinSmoothClosed(poly.slice(0, -1));
      const mid = Math.floor(smoothed.length / 2);
      const s1 = dpSimplify(smoothed.slice(0, mid + 1), effectiveEps);
      const s2 = dpSimplify(smoothed.slice(mid), effectiveEps);
      const simp = s1.slice(0, -1).concat(s2);
      if (simp.length >= 4) {
        loops.push(simp);
      }
    }
  }

  return loops;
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

      const entries = MS_TABLE[code];
      if (!entries) continue;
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

function extractClosedLoopsFromMask(
  mask: Uint8Array,
  gw: number,
  gh: number,
  smoothEps: number,
): Point2D[][] {
  const segs: [Point2D, Point2D][] = [];
  const edgePt = (x: number, y: number, edge: number): Point2D =>
    edge === 0
      ? [x + 0.5, y]
      : edge === 1
        ? [x + 1, y + 0.5]
        : edge === 2
          ? [x + 0.5, y + 1]
          : [x, y + 0.5];

  for (let y = 0; y < gh - 1; y++) {
    for (let x = 0; x < gw - 1; x++) {
      const code =
        (mask[y * gw + x]! << 3) |
        (mask[y * gw + x + 1]! << 2) |
        (mask[(y + 1) * gw + x + 1]! << 1) |
        mask[(y + 1) * gw + x]!;
      const entries = MS_TABLE[code];
      if (!entries) continue;
      for (const [e1, e2] of entries) {
        segs.push([edgePt(x, y, e1), edgePt(x, y, e2)]);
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

function classifyCrestChannel(r: number, g: number, b: number, lum: number): number {
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  const chroma = maxC - minC;

  if (lum < 75 && chroma < 40) return 0;
  if (chroma >= 35) {
    return r >= b ? 1 : 2;
  }
  return 3;
}

/**
 * Vetoriza um buffer RGBA em polilinhas fechadas normalizadas `[-0.5 .. 0.5]`.
 * - `smart`: Alpha (PNG transparente) ou Distância Cromática do Fundo (preserva degradês claros).
 * - `bw`: Limiar de luminância P&B.
 * - `color`: Separação por canais cromáticos para brasões.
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
    const field = new Float32Array(gw * gh);
    const level = 255 - options.threshold;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const alpha = rgba[i + 3] ?? 255;
        if (alpha < 40) continue;
        const lum =
          0.299 * (rgba[i] ?? 0) + 0.587 * (rgba[i + 1] ?? 0) + 0.114 * (rgba[i + 2] ?? 0);
        const inkScore = options.invert ? lum : 255 - lum;
        field[(y + 1) * gw + (x + 1)] = inkScore;
      }
    }
    rawLoops.push(...extractSubpixelLoopsFromField(field, gw, gh, level, options.smoothEps));
  } else {
    const [bgR, bgG, bgB] = estimateBorderBackground(rgba, width, height);
    const sensitivity = options.colorSensitivity ?? 36;
    const masks = [
      new Uint8Array(gw * gh),
      new Uint8Array(gw * gh),
      new Uint8Array(gw * gh),
      new Uint8Array(gw * gh),
    ];

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const alpha = rgba[i + 3] ?? 255;
        if (alpha < 40) continue;

        const r = rgba[i] ?? 0;
        const g = rgba[i + 1] ?? 0;
        const b = rgba[i + 2] ?? 0;
        const distBg = Math.hypot(r - bgR, g - bgG, b - bgB);
        if (distBg < sensitivity) continue;

        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const ch = classifyCrestChannel(r, g, b, lum);
        masks[ch]![(y + 1) * gw + (x + 1)] = 1;
      }
    }

    for (const mask of masks) {
      rawLoops.push(...extractClosedLoopsFromMask(mask, gw, gh, options.smoothEps));
    }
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

  // Despeckle: remove micro-ilhas de compressão/reflexo preservando fallback
  const minArea = Math.max(4.0, rawBw * rawBh * 0.00018);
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
    isHighComplexity: segCount > 3500,
  };
}

/**
 * Vetoriza um `HTMLImageElement` no navegador (Canvas offscreen em alta resolução até 640px).
 * Preserva transparência real (`alpha`) no modo `'smart'`.
 */
export function vectorizeImageElement(
  img: HTMLImageElement,
  options: VectorizeOptions,
): VectorizeResult {
  const maxDim = 640;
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
