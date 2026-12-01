import fs from 'node:fs';
import path from 'node:path';
import opentype, { type Font, type PathCommand } from 'opentype.js';
import { getFontOption } from '@/config/fonts';
import { cleanPolyline, computeBoundingBox, mapFacePoint } from './geometry';
import type {
  CadValidationIssue,
  FaceRegion,
  Point2D,
  Polyline2D,
  TextEngravingInput,
} from './types';

const fontCache = new Map<string, Font>();

/**
 * Carrega e faz cache em memória de uma fonte `.TTF`/`.OTF` de `public/fonts/`.
 */
export function loadFontSync(fontId: string): Font {
  const fontOpt = getFontOption(fontId);
  const cached = fontCache.get(fontOpt.fileName);
  if (cached) return cached;

  const fontPath = path.join(process.cwd(), 'public', 'fonts', fontOpt.fileName);
  const buf = fs.readFileSync(fontPath);
  const arrayBuffer = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const font = opentype.parse(arrayBuffer);
  fontCache.set(fontOpt.fileName, font);
  return font;
}

/**
 * Discretiza uma curva Bézier quadrática usando subdivisão adaptativa por erro de corda.
 */
function flattenQuadratic(
  p0: Point2D,
  p1: Point2D,
  p2: Point2D,
  tolerance: number,
  out: Point2D[],
  depth = 0,
): void {
  const mx = (p0[0] + p2[0]) / 2;
  const my = (p0[1] + p2[1]) / 2;
  const err = Math.hypot(p1[0] - mx, p1[1] - my);

  if (err <= tolerance || depth >= 8) {
    out.push(p2);
    return;
  }

  const p01: Point2D = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
  const p12: Point2D = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
  const p012: Point2D = [(p01[0] + p12[0]) / 2, (p01[1] + p12[1]) / 2];

  flattenQuadratic(p0, p01, p012, tolerance, out, depth + 1);
  flattenQuadratic(p012, p12, p2, tolerance, out, depth + 1);
}

/**
 * Discretiza uma curva Bézier cúbica usando subdivisão adaptativa por erro de corda.
 */
function flattenCubic(
  p0: Point2D,
  p1: Point2D,
  p2: Point2D,
  p3: Point2D,
  tolerance: number,
  out: Point2D[],
  depth = 0,
): void {
  const dx = p3[0] - p0[0];
  const dy = p3[1] - p0[1];
  const len = Math.hypot(dx, dy);

  let err: number;
  if (len <= 1e-6) {
    err = Math.max(
      Math.hypot(p1[0] - p0[0], p1[1] - p0[1]),
      Math.hypot(p2[0] - p0[0], p2[1] - p0[1]),
    );
  } else {
    const d1 = Math.abs((p1[0] - p3[0]) * dy - (p1[1] - p3[1]) * dx) / len;
    const d2 = Math.abs((p2[0] - p3[0]) * dy - (p2[1] - p3[1]) * dx) / len;
    err = Math.max(d1, d2);
  }

  if (err <= tolerance || depth >= 8) {
    out.push(p3);
    return;
  }

  const p01: Point2D = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
  const p12: Point2D = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
  const p23: Point2D = [(p2[0] + p3[0]) / 2, (p2[1] + p3[1]) / 2];
  const p012: Point2D = [(p01[0] + p12[0]) / 2, (p01[1] + p12[1]) / 2];
  const p123: Point2D = [(p12[0] + p23[0]) / 2, (p12[1] + p23[1]) / 2];
  const p0123: Point2D = [(p012[0] + p123[0]) / 2, (p012[1] + p123[1]) / 2];

  flattenCubic(p0, p01, p012, p0123, tolerance, out, depth + 1);
  flattenCubic(p0123, p123, p23, p3, tolerance, out, depth + 1);
}

/**
 * Converte comandos `opentype.js` em uma lista de polilinhas fechadas independentes (`closed: true`),
 * preservando contornos externos e furos internos (miolos de `O`, `A`, `B`, `D`, `P`, etc.).
 */
export function pathCommandsToClosedPolylines(
  commands: readonly PathCommand[],
  chordToleranceMm = 0.08,
): Polyline2D[] {
  const loops: Polyline2D[] = [];
  let current: Point2D[] = [];
  let cursor: Point2D = [0, 0];

  const flushLoop = () => {
    if (current.length >= 3) {
      const cleaned = cleanPolyline(current, true);
      if (cleaned.points.length >= 3) {
        loops.push(cleaned);
      }
    }
    current = [];
  };

  for (const cmd of commands) {
    switch (cmd.type) {
      case 'M': {
        flushLoop();
        // opentype.js usa Y-down no getPath; inverter Y para plano Y-up do DXF
        cursor = [cmd.x, -cmd.y];
        current.push(cursor);
        break;
      }
      case 'L': {
        cursor = [cmd.x, -cmd.y];
        current.push(cursor);
        break;
      }
      case 'Q': {
        const p1: Point2D = [cmd.x1, -cmd.y1];
        const p2: Point2D = [cmd.x, -cmd.y];
        flattenQuadratic(cursor, p1, p2, chordToleranceMm, current);
        cursor = p2;
        break;
      }
      case 'C': {
        const p1: Point2D = [cmd.x1, -cmd.y1];
        const p2: Point2D = [cmd.x2, -cmd.y2];
        const p3: Point2D = [cmd.x, -cmd.y];
        flattenCubic(cursor, p1, p2, p3, chordToleranceMm, current);
        cursor = p3;
        break;
      }
      case 'Z': {
        flushLoop();
        break;
      }
    }
  }

  flushLoop();
  return loops;
}

export interface TextToPolylineResult {
  polylines: Polyline2D[];
  issues: CadValidationIssue[];
  measuredHeightMm: number;
}

/**
 * Converte texto multi-linha em polilinhas fechadas (`GRAVACAO`) usando fontes `.TTF`/`.OTF` reais
 * e projeta na face alvo do molde planificado com checagem de altura mínima e Safe Zone.
 */
export function convertTextToPolylines(
  input: TextEngravingInput,
  faceRegion: FaceRegion,
  minTextHeightMm = 3.5,
): TextToPolylineResult {
  const trimmed = input.text.trim();
  if (!trimmed) {
    return { polylines: [], issues: [], measuredHeightMm: 0 };
  }

  const font = loadFontSync(input.fontId);
  const lines = input.text.split(/\r?\n/);
  const sizeScale = input.sizePercent / 100;
  const baseFontSizeMm = Math.min(faceRegion.fw, faceRegion.fh) * 0.16 * sizeScale;
  const lineHeightMm = baseFontSizeMm * 1.25;
  const maxSafeW = Math.max(10, faceRegion.fw - 2 * faceRegion.safeMarginMm);

  const localPolylines: Polyline2D[] = [];
  let minMeasuredLineHeight = Number.POSITIVE_INFINITY;

  const totalLinesHeight = (lines.length - 1) * lineHeightMm;

  for (let i = 0; i < lines.length; i++) {
    const lineText = lines[i] ?? '';
    if (!lineText.trim()) continue;

    const rawPath = font.getPath(lineText, 0, 0, baseFontSizeMm);
    const rawPolys = pathCommandsToClosedPolylines(rawPath.commands, 0.08);
    if (rawPolys.length === 0) continue;

    const bbox = computeBoundingBox(rawPolys);
    const fitScale = bbox.width > maxSafeW ? maxSafeW / bbox.width : 1;
    const effectiveHeight = bbox.height * fitScale;
    if (effectiveHeight > 0 && effectiveHeight < minMeasuredLineHeight) {
      minMeasuredLineHeight = effectiveHeight;
    }

    const lineCenterX = (bbox.minX + bbox.maxX) / 2;
    const lineCenterY = (bbox.minY + bbox.maxY) / 2;
    const lineOffsetY = totalLinesHeight / 2 - i * lineHeightMm;

    for (const poly of rawPolys) {
      localPolylines.push({
        closed: true,
        points: poly.points.map(([px, py]) => [
          (px - lineCenterX) * fitScale,
          (py - lineCenterY) * fitScale + lineOffsetY,
        ]),
      });
    }
  }

  if (localPolylines.length === 0) {
    return { polylines: [], issues: [], measuredHeightMm: 0 };
  }

  const measuredHeightMm = Number.isFinite(minMeasuredLineHeight) ? minMeasuredLineHeight : 0;
  const issues: CadValidationIssue[] = [];

  if (measuredHeightMm > 0 && measuredHeightMm < minTextHeightMm) {
    issues.push({
      code: 'TEXT_BELOW_MIN_HEIGHT',
      severity: 'warning',
      message: `Altura do texto (${measuredHeightMm.toFixed(1)} mm) abaixo do mínimo legível no laser (${minTextHeightMm.toFixed(1)} mm).`,
      meta: { measuredHeightMm: Number(measuredHeightMm.toFixed(2)), minTextHeightMm },
    });
  }

  // Checa Safe Zone no referencial local da face antes de rotacionar para o molde planificado
  const offX = (input.posXPercent / 100 - 0.5) * faceRegion.fw;
  const offY = (0.5 - input.posYPercent / 100) * faceRegion.fh;
  const rotUserRad = (-input.rotationDeg * Math.PI) / 180;
  const cosU = Math.cos(rotUserRad);
  const sinU = Math.sin(rotUserRad);

  const faceLocalPlaced: Polyline2D[] = [];
  const globalPolylines: Polyline2D[] = [];

  for (const poly of localPolylines) {
    const localPts: Point2D[] = [];
    const globalPts: Point2D[] = [];

    for (const [lx, ly] of poly.points) {
      const rx = lx * cosU - ly * sinU + offX;
      const ry = lx * sinU + ly * cosU + offY;
      localPts.push([rx, ry]);
      globalPts.push(mapFacePoint(faceRegion.cx, faceRegion.cy, faceRegion.rotFaceRad, rx, ry));
    }

    faceLocalPlaced.push({ closed: true, points: localPts });
    globalPolylines.push({ closed: true, points: globalPts });
  }

  const placedBox = computeBoundingBox(faceLocalPlaced);
  const halfSafeW = faceRegion.fw / 2 - faceRegion.safeMarginMm;
  const halfSafeH = faceRegion.fh / 2 - faceRegion.safeMarginMm;

  if (
    placedBox.minX < -halfSafeW - 0.05 ||
    placedBox.maxX > halfSafeW + 0.05 ||
    placedBox.minY < -halfSafeH - 0.05 ||
    placedBox.maxY > halfSafeH + 0.05
  ) {
    issues.push({
      code: 'OUTSIDE_SAFE_ZONE',
      severity: 'warning',
      message: `Texto na face "${faceRegion.face}" invade a margem de segurança (${faceRegion.safeMarginMm} mm).`,
      meta: { face: faceRegion.face, safeMarginMm: faceRegion.safeMarginMm },
    });
  }

  return {
    polylines: globalPolylines,
    issues,
    measuredHeightMm,
  };
}
