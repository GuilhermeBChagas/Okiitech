import {
  computeBoundingBox,
  rotatePolylines90CCW,
  rotateSegments90CCW,
  translatePolylines,
  translateSegments,
} from './geometry';
import type {
  BoundingBox2D,
  CadType,
  CadValidationIssue,
  Polyline2D,
  Segment2D,
  SheetConfig,
} from './types';

export interface SheetFitInput {
  cut: Polyline2D[];
  crease: Segment2D[];
  engrave: Polyline2D[];
  cadType: CadType;
  sheet: SheetConfig;
}

export interface SheetFitResult {
  cut: Polyline2D[];
  crease: Segment2D[];
  engrave: Polyline2D[];
  boundingBox: BoundingBox2D;
  usableSheetMm: { width: number; height: number };
  fitsSheet: boolean;
  wasRotated90: boolean;
  issues: CadValidationIssue[];
}

/**
 * Calcula a área útil disponível para o tipo de material e normaliza o molde na origem `(0, 0)`.
 * Caso exceda na orientação normal (`0°`) mas caiba rotacionado `90°`, aplica rotação automática.
 */
export function fitAndNormalizeToSheet(input: SheetFitInput): SheetFitResult {
  const usableW =
    input.cadType === 'fold'
      ? input.sheet.paperSheetWidthMm - 2 * input.sheet.paperMarginMm
      : input.sheet.mdfMaxWidthMm;
  const usableH =
    input.cadType === 'fold'
      ? input.sheet.paperSheetHeightMm - 2 * input.sheet.paperMarginMm
      : input.sheet.mdfMaxHeightMm;

  let cut = input.cut;
  let crease = input.crease;
  let engrave = input.engrave;

  const rawBox = computeBoundingBox([...cut, ...engrave], crease);
  const fitsNormal = rawBox.width <= usableW + 1e-3 && rawBox.height <= usableH + 1e-3;
  const fitsRotated = rawBox.height <= usableW + 1e-3 && rawBox.width <= usableH + 1e-3;

  let wasRotated90 = false;
  if (!fitsNormal && fitsRotated) {
    cut = rotatePolylines90CCW(cut);
    engrave = rotatePolylines90CCW(engrave);
    crease = rotateSegments90CCW(crease);
    wasRotated90 = true;
  }

  const boxBeforeShift = computeBoundingBox([...cut, ...engrave], crease);
  const dx = -boxBeforeShift.minX;
  const dy = -boxBeforeShift.minY;

  cut = translatePolylines(cut, dx, dy);
  engrave = translatePolylines(engrave, dx, dy);
  crease = translateSegments(crease, dx, dy);

  const boundingBox = computeBoundingBox([...cut, ...engrave], crease);
  const fitsSheet = boundingBox.width <= usableW + 1e-3 && boundingBox.height <= usableH + 1e-3;

  const issues: CadValidationIssue[] = [];
  if (!fitsSheet) {
    issues.push({
      code: 'EXCEEDS_SHEET_BOUNDS',
      severity: 'error',
      message: `Molde (${boundingBox.width.toFixed(0)} × ${boundingBox.height.toFixed(0)} mm) excede a área útil da folha/mesa (${usableW} × ${usableH} mm).`,
      meta: {
        widthMm: Number(boundingBox.width.toFixed(2)),
        heightMm: Number(boundingBox.height.toFixed(2)),
        usableWidthMm: usableW,
        usableHeightMm: usableH,
      },
    });
  }

  return {
    cut,
    crease,
    engrave,
    boundingBox,
    usableSheetMm: { width: usableW, height: usableH },
    fitsSheet,
    wasRotated90,
    issues,
  };
}
