import type { BoundingBox2D, Point2D, Polyline2D, Segment2D } from './types';

const DEFAULT_EPSILON = 1e-4;

/**
 * Calcula distância euclidiana entre dois pontos 2D.
 */
export function distance2D(a: Point2D, b: Point2D): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

/**
 * Remove vértices consecutivos duplicados e garante fechamento limpo sem ponto final redundante.
 */
export function cleanPolyline(
  points: readonly Point2D[],
  closed: boolean,
  epsilon = DEFAULT_EPSILON,
): Polyline2D {
  const cleaned: Point2D[] = [];
  for (const pt of points) {
    const prev = cleaned[cleaned.length - 1];
    if (!prev || distance2D(prev, pt) > epsilon) {
      cleaned.push([pt[0], pt[1]]);
    }
  }

  if (closed && cleaned.length > 1) {
    const first = cleaned[0]!;
    const last = cleaned[cleaned.length - 1]!;
    if (distance2D(first, last) <= epsilon) {
      cleaned.pop();
    }
  }

  return { points: cleaned, closed };
}

/**
 * Converte uma polilinha em segmentos individuais `[x1, y1, x2, y2]`.
 */
export function polylineToSegments(poly: Polyline2D): Segment2D[] {
  const pts = poly.points;
  if (pts.length < 2) return [];
  const segs: Segment2D[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    segs.push([a[0], a[1], b[0], b[1]]);
  }
  if (poly.closed && pts.length > 2) {
    const last = pts[pts.length - 1]!;
    const first = pts[0]!;
    segs.push([last[0], last[1], first[0], first[1]]);
  }
  return segs;
}

function quantizeCoord(v: number, precision: number): string {
  const rounded = Number(v.toFixed(precision));
  return Object.is(rounded, -0) ? '0' : rounded.toFixed(precision);
}

/**
 * Gera chave canônica não-direcional para detectar segmentos duplicados sobrepostos.
 */
export function canonicalSegmentKey(seg: Segment2D, precision = 3): string {
  const a = `${quantizeCoord(seg[0], precision)},${quantizeCoord(seg[1], precision)}`;
  const b = `${quantizeCoord(seg[2], precision)},${quantizeCoord(seg[3], precision)}`;
  return a <= b ? `${a}|${b}` : `${b}|${a}`;
}

/**
 * Remove segmentos degenerados e duplicados exatos (independentemente da direção).
 * Garante zero passagens duplas do feixe laser no SmartCarve.
 */
export function deduplicateOpenSegments(
  segments: readonly Segment2D[],
  precision = 3,
): Segment2D[] {
  const seen = new Set<string>();
  const unique: Segment2D[] = [];

  for (const seg of segments) {
    if (Math.hypot(seg[2] - seg[0], seg[3] - seg[1]) <= 1e-4) {
      continue;
    }
    const key = canonicalSegmentKey(seg, precision);
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(seg);
    }
  }

  return unique;
}

/**
 * Subdivide uma linha de vinco em traços simétricos quando `creaseMode === 'dashed'`.
 * Garante que ambas as extremidades comecem e terminem com traço visível.
 */
export function subdivideDashedLine(
  p1: Point2D,
  p2: Point2D,
  dashMm: number,
  gapMm: number,
): Segment2D[] {
  const len = distance2D(p1, p2);
  if (len <= 1e-4) return [];
  if (len <= dashMm || dashMm <= 0 || gapMm <= 0) {
    return [[p1[0], p1[1], p2[0], p2[1]]];
  }

  const ux = (p2[0] - p1[0]) / len;
  const uy = (p2[1] - p1[1]) / len;
  const period = dashMm + gapMm;
  const count = Math.max(1, Math.floor((len + gapMm) / period));
  const usedLen = count * dashMm + (count - 1) * gapMm;
  const startOffset = Math.max(0, (len - usedLen) / 2);

  const segs: Segment2D[] = [];
  for (let i = 0; i < count; i++) {
    const s = startOffset + i * period;
    const e = Math.min(len, s + dashMm);
    if (e - s > 0.05) {
      segs.push([p1[0] + ux * s, p1[1] + uy * s, p1[0] + ux * e, p1[1] + uy * e]);
    }
  }

  return segs;
}

/**
 * Calcula o bounding box global envolvendo polilinhas e segmentos.
 */
export function computeBoundingBox(
  polylines: readonly Polyline2D[],
  segments: readonly Segment2D[] = [],
): BoundingBox2D {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const poly of polylines) {
    for (const [x, y] of poly.points) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }

  for (const [x1, y1, x2, y2] of segments) {
    minX = Math.min(minX, x1, x2);
    minY = Math.min(minY, y1, y2);
    maxX = Math.max(maxX, x1, x2);
    maxY = Math.max(maxY, y1, y2);
  }

  if (!Number.isFinite(minX)) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

/**
 * Translada polilinhas em `(dx, dy)`.
 */
export function translatePolylines(
  polylines: readonly Polyline2D[],
  dx: number,
  dy: number,
): Polyline2D[] {
  return polylines.map((poly) => ({
    closed: poly.closed,
    points: poly.points.map(([x, y]) => [x + dx, y + dy] as Point2D),
  }));
}

/**
 * Translada segmentos em `(dx, dy)`.
 */
export function translateSegments(
  segments: readonly Segment2D[],
  dx: number,
  dy: number,
): Segment2D[] {
  return segments.map(([x1, y1, x2, y2]) => [x1 + dx, y1 + dy, x2 + dx, y2 + dy]);
}

/**
 * Rotaciona um ponto 90° no sentido anti-horário: `(x, y) -> (-y, x)`.
 */
export function rotatePoint90CCW([x, y]: Point2D): Point2D {
  return [-y, x];
}

/**
 * Rotaciona polilinhas em 90° anti-horário.
 */
export function rotatePolylines90CCW(polylines: readonly Polyline2D[]): Polyline2D[] {
  return polylines.map((poly) => ({
    closed: poly.closed,
    points: poly.points.map(rotatePoint90CCW),
  }));
}

/**
 * Rotaciona segmentos em 90° anti-horário.
 */
export function rotateSegments90CCW(segments: readonly Segment2D[]): Segment2D[] {
  return segments.map(([x1, y1, x2, y2]) => [-y1, x1, -y2, x2]);
}

/**
 * Soma o comprimento total de uma polilinha em milímetros.
 */
export function computePolylineLength(poly: Polyline2D): number {
  let len = 0;
  for (const [x1, y1, x2, y2] of polylineToSegments(poly)) {
    len += Math.hypot(x2 - x1, y2 - y1);
  }
  return len;
}

/**
 * Soma o comprimento total de um conjunto de polilinhas em milímetros.
 */
export function computeTotalPolylinesLength(polylines: readonly Polyline2D[]): number {
  return polylines.reduce((acc, poly) => acc + computePolylineLength(poly), 0);
}

/**
 * Soma o comprimento total de segmentos em milímetros.
 */
export function computeTotalSegmentsLength(segments: readonly Segment2D[]): number {
  return segments.reduce((acc, [x1, y1, x2, y2]) => acc + Math.hypot(x2 - x1, y2 - y1), 0);
}

/**
 * Projeta um ponto local `(lx, ly)` da face para o espaço global do molde planificado.
 */
export function mapFacePoint(
  cx: number,
  cy: number,
  rotFaceRad: number,
  lx: number,
  ly: number,
): Point2D {
  const c = Math.cos(rotFaceRad);
  const s = Math.sin(rotFaceRad);
  return [cx + lx * c - ly * s, cy + lx * s + ly * c];
}
