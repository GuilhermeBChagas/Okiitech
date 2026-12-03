import { cleanPolyline } from './geometry';
import type { Point2D } from './types';

export interface SvgParseResult {
  paths: Point2D[][];
  aspect: number;
  segCount: number;
  isHighComplexity: boolean;
}

type AffineMatrix = readonly [number, number, number, number, number, number];
const IDENTITY_MATRIX: AffineMatrix = [1, 0, 0, 1, 0, 0];

function multiplyMatrix(m1: AffineMatrix, m2: AffineMatrix): AffineMatrix {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

function applyMatrix(m: AffineMatrix, [x, y]: Point2D): Point2D {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

function parseTransformAttr(raw: string | null): AffineMatrix {
  if (!raw) return IDENTITY_MATRIX;
  let mat: AffineMatrix = IDENTITY_MATRIX;
  const opRe = /(translate|scale|rotate|matrix)\s*\(([^)]*)\)/gi;
  let match: RegExpExecArray | null;

  while (true) {
    match = opRe.exec(raw);
    if (!match) break;
    const op = (match[1] ?? '').toLowerCase();
    const nums = (match[2] ?? '')
      .trim()
      .split(/[\s,]+/)
      .filter(Boolean)
      .map(Number);

    let next: AffineMatrix = IDENTITY_MATRIX;
    if (op === 'translate' && nums.length >= 1) {
      next = [1, 0, 0, 1, nums[0] ?? 0, nums[1] ?? 0];
    } else if (op === 'scale' && nums.length >= 1) {
      const sx = nums[0] ?? 1;
      const sy = nums[1] ?? sx;
      next = [sx, 0, 0, sy, 0, 0];
    } else if (op === 'rotate' && nums.length >= 1) {
      const rad = ((nums[0] ?? 0) * Math.PI) / 180;
      const c = Math.cos(rad);
      const s = Math.sin(rad);
      if (nums.length >= 3) {
        const cx = nums[1] ?? 0;
        const cy = nums[2] ?? 0;
        next = multiplyMatrix(multiplyMatrix([1, 0, 0, 1, cx, cy], [c, s, -s, c, 0, 0]), [
          1,
          0,
          0,
          1,
          -cx,
          -cy,
        ]);
      } else {
        next = [c, s, -s, c, 0, 0];
      }
    } else if (op === 'matrix' && nums.length === 6) {
      next = [nums[0]!, nums[1]!, nums[2]!, nums[3]!, nums[4]!, nums[5]!];
    }
    mat = multiplyMatrix(mat, next);
  }
  return mat;
}

function parseAttr(tag: string, name: string): string | null {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i');
  const match = re.exec(tag);
  return match ? (match[1] ?? match[2] ?? null) : null;
}

function flattenQuad(
  p0: Point2D,
  p1: Point2D,
  p2: Point2D,
  tol: number,
  out: Point2D[],
  depth = 0,
): void {
  const mx = (p0[0] + p2[0]) / 2;
  const my = (p0[1] + p2[1]) / 2;
  if (Math.hypot(p1[0] - mx, p1[1] - my) <= tol || depth >= 9) {
    out.push(p2);
    return;
  }
  const p01: Point2D = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
  const p12: Point2D = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
  const p012: Point2D = [(p01[0] + p12[0]) / 2, (p01[1] + p12[1]) / 2];
  flattenQuad(p0, p01, p012, tol, out, depth + 1);
  flattenQuad(p012, p12, p2, tol, out, depth + 1);
}

function flattenCubic(
  p0: Point2D,
  p1: Point2D,
  p2: Point2D,
  p3: Point2D,
  tol: number,
  out: Point2D[],
  depth = 0,
): void {
  const dx = p3[0] - p0[0];
  const dy = p3[1] - p0[1];
  const len = Math.hypot(dx, dy);
  const err =
    len <= 1e-6
      ? Math.max(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), Math.hypot(p2[0] - p0[0], p2[1] - p0[1]))
      : Math.max(
          Math.abs((p1[0] - p3[0]) * dy - (p1[1] - p3[1]) * dx) / len,
          Math.abs((p2[0] - p3[0]) * dy - (p2[1] - p3[1]) * dx) / len,
        );
  if (err <= tol || depth >= 9) {
    out.push(p3);
    return;
  }
  const p01: Point2D = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
  const p12: Point2D = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
  const p23: Point2D = [(p2[0] + p3[0]) / 2, (p2[1] + p3[1]) / 2];
  const p012: Point2D = [(p01[0] + p12[0]) / 2, (p01[1] + p12[1]) / 2];
  const p123: Point2D = [(p12[0] + p23[0]) / 2, (p12[1] + p23[1]) / 2];
  const p0123: Point2D = [(p012[0] + p123[0]) / 2, (p012[1] + p123[1]) / 2];
  flattenCubic(p0, p01, p012, p0123, tol, out, depth + 1);
  flattenCubic(p0123, p123, p23, p3, tol, out, depth + 1);
}

/**
 * Converte arco elíptico SVG (`A`/`a`) em pontos suaves seguindo parametrização W3C SVG 1.1 F.6.5.
 */
function flattenSvgArc(
  p0: Point2D,
  rawRx: number,
  rawRy: number,
  xAxisRotDeg: number,
  largeArcFlag: number,
  sweepFlag: number,
  p1: Point2D,
  tol: number,
  out: Point2D[],
): void {
  if (Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) <= 1e-6) return;
  let rx = Math.abs(rawRx);
  let ry = Math.abs(rawRy);
  if (rx <= 1e-6 || ry <= 1e-6) {
    out.push(p1);
    return;
  }

  const phi = (xAxisRotDeg * Math.PI) / 180;
  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);

  const dx2 = (p0[0] - p1[0]) / 2;
  const dy2 = (p0[1] - p1[1]) / 2;
  const x1p = cosPhi * dx2 + sinPhi * dy2;
  const y1p = -sinPhi * dx2 + cosPhi * dy2;

  const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lambda > 1) {
    const scale = Math.sqrt(lambda);
    rx *= scale;
    ry *= scale;
  }

  const rxSq = rx * rx;
  const rySq = ry * ry;
  const x1pSq = x1p * x1p;
  const y1pSq = y1p * y1p;

  const denom = rxSq * y1pSq + rySq * x1pSq;
  const num = Math.max(0, rxSq * rySq - denom);
  const factor = denom > 1e-12 ? Math.sqrt(num / denom) * (largeArcFlag === sweepFlag ? -1 : 1) : 0;

  const cxp = factor * ((rx * y1p) / ry);
  const cyp = factor * (-(ry * x1p) / rx);

  const cx = cosPhi * cxp - sinPhi * cyp + (p0[0] + p1[0]) / 2;
  const cy = sinPhi * cxp + cosPhi * cyp + (p0[1] + p1[1]) / 2;

  const vecAngle = (ux: number, uy: number, vx: number, vy: number) => {
    const dot = ux * vx + uy * vy;
    const len = Math.hypot(ux, uy) * Math.hypot(vx, vy);
    const ratio = len > 1e-12 ? Math.max(-1, Math.min(1, dot / len)) : 1;
    const sign = ux * vy - uy * vx < 0 ? -1 : 1;
    return sign * Math.acos(ratio);
  };

  const ux = (x1p - cxp) / rx;
  const uy = (y1p - cyp) / ry;
  const vx = (-x1p - cxp) / rx;
  const vy = (-y1p - cyp) / ry;

  const theta1 = vecAngle(1, 0, ux, uy);
  let deltaTheta = vecAngle(ux, uy, vx, vy);
  if (sweepFlag === 0 && deltaTheta > 0) deltaTheta -= Math.PI * 2;
  if (sweepFlag === 1 && deltaTheta < 0) deltaTheta += Math.PI * 2;

  const maxR = Math.max(rx, ry);
  const maxAngleStep = maxR > tol ? 2 * Math.acos(Math.max(-1, 1 - tol / maxR)) : 0.25;
  const stepAngle = Math.max(0.06, Math.min(0.35, maxAngleStep));
  const steps = Math.min(64, Math.max(8, Math.ceil(Math.abs(deltaTheta) / stepAngle)));

  for (let i = 1; i <= steps; i++) {
    const t = theta1 + (deltaTheta * i) / steps;
    const xEl = rx * Math.cos(t);
    const yEl = ry * Math.sin(t);
    out.push([cx + cosPhi * xEl - sinPhi * yEl, cy + sinPhi * xEl + cosPhi * yEl]);
  }
}

function parseSvgPathData(d: string, tol: number): Point2D[][] {
  const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g);
  if (!tokens) return [];

  const loops: Point2D[][] = [];
  let current: Point2D[] = [];
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  let lastCmd = '';
  let lastCtrl: Point2D | null = null;
  let idx = 0;

  const isCmd = (t: string | undefined) => Boolean(t && /^[a-zA-Z]$/.test(t));
  const nextNum = () => Number(tokens[idx++] ?? 0);

  const flush = () => {
    if (current.length >= 3) {
      const cleaned = cleanPolyline(current, true, 1e-4);
      if (cleaned.points.length >= 3) loops.push(cleaned.points);
    }
    current = [];
  };

  while (idx < tokens.length) {
    let cmd = tokens[idx]!;
    if (isCmd(cmd)) {
      idx++;
    } else {
      cmd = lastCmd === 'M' ? 'L' : lastCmd === 'm' ? 'l' : lastCmd;
    }

    const rel = cmd === cmd.toLowerCase();
    const upper = cmd.toUpperCase();

    if (upper === 'Z') {
      flush();
      cx = sx;
      cy = sy;
      lastCtrl = null;
      lastCmd = cmd;
      continue;
    }

    if (upper === 'M') {
      const nx = nextNum() + (rel ? cx : 0);
      const ny = nextNum() + (rel ? cy : 0);
      flush();
      cx = nx;
      cy = ny;
      sx = nx;
      sy = ny;
      current.push([cx, cy]);
      lastCtrl = null;
      lastCmd = cmd;
      continue;
    }

    if (upper === 'L') {
      cx = nextNum() + (rel ? cx : 0);
      cy = nextNum() + (rel ? cy : 0);
      current.push([cx, cy]);
      lastCtrl = null;
      lastCmd = cmd;
      continue;
    }

    if (upper === 'H') {
      cx = nextNum() + (rel ? cx : 0);
      current.push([cx, cy]);
      lastCtrl = null;
      lastCmd = cmd;
      continue;
    }

    if (upper === 'V') {
      cy = nextNum() + (rel ? cy : 0);
      current.push([cx, cy]);
      lastCtrl = null;
      lastCmd = cmd;
      continue;
    }

    if (upper === 'Q') {
      const x1 = nextNum() + (rel ? cx : 0);
      const y1 = nextNum() + (rel ? cy : 0);
      const x = nextNum() + (rel ? cx : 0);
      const y = nextNum() + (rel ? cy : 0);
      flattenQuad([cx, cy], [x1, y1], [x, y], tol, current);
      lastCtrl = [x1, y1];
      cx = x;
      cy = y;
      lastCmd = cmd;
      continue;
    }

    if (upper === 'T') {
      const rx: number = lastCtrl && /[QqTt]/.test(lastCmd) ? 2 * cx - lastCtrl[0] : cx;
      const ry: number = lastCtrl && /[QqTt]/.test(lastCmd) ? 2 * cy - lastCtrl[1] : cy;
      const x = nextNum() + (rel ? cx : 0);
      const y = nextNum() + (rel ? cy : 0);
      flattenQuad([cx, cy], [rx, ry], [x, y], tol, current);
      lastCtrl = [rx, ry];
      cx = x;
      cy = y;
      lastCmd = cmd;
      continue;
    }

    if (upper === 'C') {
      const x1 = nextNum() + (rel ? cx : 0);
      const y1 = nextNum() + (rel ? cy : 0);
      const x2 = nextNum() + (rel ? cx : 0);
      const y2 = nextNum() + (rel ? cy : 0);
      const x = nextNum() + (rel ? cx : 0);
      const y = nextNum() + (rel ? cy : 0);
      flattenCubic([cx, cy], [x1, y1], [x2, y2], [x, y], tol, current);
      lastCtrl = [x2, y2];
      cx = x;
      cy = y;
      lastCmd = cmd;
      continue;
    }

    if (upper === 'S') {
      const x1 = lastCtrl && /[CcSs]/.test(lastCmd) ? 2 * cx - lastCtrl[0] : cx;
      const y1 = lastCtrl && /[CcSs]/.test(lastCmd) ? 2 * cy - lastCtrl[1] : cy;
      const x2 = nextNum() + (rel ? cx : 0);
      const y2 = nextNum() + (rel ? cy : 0);
      const x = nextNum() + (rel ? cx : 0);
      const y = nextNum() + (rel ? cy : 0);
      flattenCubic([cx, cy], [x1, y1], [x2, y2], [x, y], tol, current);
      lastCtrl = [x2, y2];
      cx = x;
      cy = y;
      lastCmd = cmd;
      continue;
    }

    if (upper === 'A') {
      const rx = nextNum();
      const ry = nextNum();
      const xRot = nextNum();
      const largeArc = nextNum();
      const sweep = nextNum();
      const x = nextNum() + (rel ? cx : 0);
      const y = nextNum() + (rel ? cy : 0);
      flattenSvgArc([cx, cy], rx, ry, xRot, largeArc, sweep, [x, y], tol, current);
      cx = x;
      cy = y;
      lastCtrl = null;
      lastCmd = cmd;
      continue;
    }

    idx++;
  }

  flush();
  return loops;
}

function parsePointsList(raw: string): Point2D[] {
  const nums = (raw.match(/[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g) ?? []).map(Number);
  const pts: Point2D[] = [];
  for (let i = 0; i + 1 < nums.length; i += 2) {
    pts.push([nums[i]!, nums[i + 1]!]);
  }
  return pts;
}

/**
 * Lê um arquivo `.SVG` diretamente no plano vetorial (sem rasterizar e sem injetar no DOM),
 * extraindo caminhos, arcos elípticos, formas básicas e transformações em polilinhas fechadas `[-0.5 .. 0.5]`.
 */
export function parseSvgToNormalizedPaths(svgContent: string): SvgParseResult {
  const vbMatch = /viewBox\s*=\s*["']\s*([^"']+)\s*["']/i.exec(svgContent);
  let vbW = 200;
  let vbH = 200;
  if (vbMatch?.[1]) {
    const parts = vbMatch[1]
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (parts.length === 4 && Number.isFinite(parts[2]) && Number.isFinite(parts[3])) {
      vbW = Math.max(parts[2]!, 10);
      vbH = Math.max(parts[3]!, 10);
    }
  }
  // Tolerância fina (0.06% do viewBox) para curvas e tipografia em arco perfeitamente suaves
  const tol = Math.max(0.03, Math.max(vbW, vbH) * 0.0006);

  const rawLoops: Point2D[][] = [];
  const tagRe = /<(path|polygon|polyline|rect|circle|ellipse)\b[^>]*>/gi;
  let tagMatch: RegExpExecArray | null;

  while (true) {
    tagMatch = tagRe.exec(svgContent);
    if (!tagMatch) break;

    const fullTag = tagMatch[0];
    const tagName = (tagMatch[1] ?? '').toLowerCase();
    const fillAttr = parseAttr(fullTag, 'fill')?.toLowerCase();

    if (
      tagName === 'rect' &&
      (fillAttr === '#fff' || fillAttr === '#ffffff' || fillAttr === 'white')
    ) {
      const rw = Number(parseAttr(fullTag, 'width') ?? 0);
      const rh = Number(parseAttr(fullTag, 'height') ?? 0);
      if (rw >= vbW * 0.9 && rh >= vbH * 0.9) continue;
    }

    const matrix = parseTransformAttr(parseAttr(fullTag, 'transform'));
    const elementLoops: Point2D[][] = [];

    if (tagName === 'path') {
      const d = parseAttr(fullTag, 'd');
      if (d) elementLoops.push(...parseSvgPathData(d, tol));
    } else if (tagName === 'polygon' || tagName === 'polyline') {
      const ptsRaw = parseAttr(fullTag, 'points');
      if (ptsRaw) {
        const cleaned = cleanPolyline(parsePointsList(ptsRaw), true, 1e-4);
        if (cleaned.points.length >= 3) elementLoops.push(cleaned.points);
      }
    } else if (tagName === 'rect') {
      const x = Number(parseAttr(fullTag, 'x') ?? 0);
      const y = Number(parseAttr(fullTag, 'y') ?? 0);
      const w = Number(parseAttr(fullTag, 'width') ?? 0);
      const h = Number(parseAttr(fullTag, 'height') ?? 0);
      if (w > 0 && h > 0) {
        elementLoops.push([
          [x, y],
          [x + w, y],
          [x + w, y + h],
          [x, y + h],
        ]);
      }
    } else if (tagName === 'circle' || tagName === 'ellipse') {
      const cx = Number(parseAttr(fullTag, 'cx') ?? 0);
      const cy = Number(parseAttr(fullTag, 'cy') ?? 0);
      const rx =
        tagName === 'circle'
          ? Number(parseAttr(fullTag, 'r') ?? 0)
          : Number(parseAttr(fullTag, 'rx') ?? 0);
      const ry = tagName === 'circle' ? rx : Number(parseAttr(fullTag, 'ry') ?? 0);
      if (rx > 0 && ry > 0) {
        const steps = 48;
        const pts: Point2D[] = [];
        for (let i = 0; i < steps; i++) {
          const a = (i / steps) * Math.PI * 2;
          pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
        }
        elementLoops.push(pts);
      }
    }

    for (const loop of elementLoops) {
      rawLoops.push(loop.map((pt) => applyMatrix(matrix, pt)));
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

  const bw = Math.max(1e-3, maxX - minX);
  const bh = Math.max(1e-3, maxY - minY);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;

  let segCount = 0;
  const paths = rawLoops.map((loop) => {
    segCount += loop.length;
    return loop.map(([x, y]) => [(x - cx) / bw, (y - cy) / bh] as Point2D);
  });

  return {
    paths,
    aspect: Number((bw / bh).toFixed(4)),
    segCount,
    isHighComplexity: segCount > 3500,
  };
}
