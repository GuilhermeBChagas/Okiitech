import { cleanPolyline, computeBoundingBox, mapFacePoint } from './geometry';
import type {
  CadValidationIssue,
  FaceRegion,
  LogoEngravingInput,
  Point2D,
  Polyline2D,
} from './types';

export interface LogoToPolylineResult {
  polylines: Polyline2D[];
  issues: CadValidationIssue[];
}

/**
 * Projeta contornos fechados normalizados de logo/brasão (`[-0.5 .. 0.5]`) na face escolhida
 * do molde planificado (camada `GRAVACAO`) validando a Safe Zone.
 * Preparado para receber contornos diretos de `.SVG` ou `VTracer` na Fase 2.
 */
export function projectLogoToPolylines(
  logo: LogoEngravingInput,
  faceRegion: FaceRegion,
): LogoToPolylineResult {
  if (logo.paths.length === 0) {
    return { polylines: [], issues: [] };
  }

  const pct = logo.sizePercent / 100;
  let drawW = faceRegion.fw * pct;
  let drawH = drawW / logo.aspect;
  if (drawH > faceRegion.fh * pct) {
    drawH = faceRegion.fh * pct;
    drawW = drawH * logo.aspect;
  }

  const offX = (logo.posXPercent / 100 - 0.5) * faceRegion.fw;
  const offY = (0.5 - logo.posYPercent / 100) * faceRegion.fh;
  const rotUserRad = (-logo.rotationDeg * Math.PI) / 180;
  const cosU = Math.cos(rotUserRad);
  const sinU = Math.sin(rotUserRad);
  const ySign = logo.isYDown === false ? 1 : -1;

  const faceLocalPlaced: Polyline2D[] = [];
  const globalPolylines: Polyline2D[] = [];

  for (const loop of logo.paths) {
    const cleaned = cleanPolyline(loop, true);
    if (cleaned.points.length < 3) continue;

    const localPts: Point2D[] = [];
    const globalPts: Point2D[] = [];
    for (const [nx, ny] of cleaned.points) {
      const lx = nx * drawW;
      const ly = ny * ySign * drawH;
      const rx = lx * cosU - ly * sinU + offX;
      const ry = lx * sinU + ly * cosU + offY;
      localPts.push([rx, ry]);
      globalPts.push(mapFacePoint(faceRegion.cx, faceRegion.cy, faceRegion.rotFaceRad, rx, ry));
    }

    faceLocalPlaced.push({ closed: true, points: localPts });
    globalPolylines.push({ closed: true, points: globalPts });
  }

  const issues: CadValidationIssue[] = [];
  const placedBox = computeBoundingBox(faceLocalPlaced);
  const halfSafeW = faceRegion.fw / 2 - faceRegion.safeMarginMm;
  const halfSafeH = faceRegion.fh / 2 - faceRegion.safeMarginMm;

  if (
    globalPolylines.length > 0 &&
    (placedBox.minX < -halfSafeW - 0.05 ||
      placedBox.maxX > halfSafeW + 0.05 ||
      placedBox.minY < -halfSafeH - 0.05 ||
      placedBox.maxY > halfSafeH + 0.05)
  ) {
    issues.push({
      code: 'OUTSIDE_SAFE_ZONE',
      severity: 'warning',
      message: `Logo na face "${faceRegion.face}" invade a margem de segurança (${faceRegion.safeMarginMm} mm).`,
      meta: { face: faceRegion.face, safeMarginMm: faceRegion.safeMarginMm },
    });
  }

  return { polylines: globalPolylines, issues };
}
