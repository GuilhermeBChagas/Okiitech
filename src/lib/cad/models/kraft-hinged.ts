import { cleanPolyline, subdivideDashedLine } from '../geometry';
import type { FaceKey, FaceRegion, MaterialSpec, Point2D, Polyline2D, Segment2D } from '../types';

export interface FoldModelOutput {
  cut: Polyline2D[];
  crease: Segment2D[];
  faces: Record<FaceKey, FaceRegion>;
}

/**
 * Gera o molde planificado da **Caixa Tampa Articulada** (Kraft 300g / Papelão Micro-ondulado).
 * - Contorno único fechado (`CORTE`, `70 = 1`) em sentido horário/anti-horário limpo.
 * - Vincos (`VINCO`) respeitando `continuous` ou `dashed` sem sobreposição ao corte.
 * - Compensação sutil de dobra pela espessura do material (`thicknessMm`).
 */
export function buildKraftHingedModel(
  widthMm: number,
  depthMm: number,
  heightMm: number,
  material: MaterialSpec,
): FoldModelOutput {
  const w = widthMm;
  const d = depthMm;
  const h = heightMm;
  // Folga de dobra proporcional à espessura (0,4 mm Kraft vs 1,5 mm Papelão)
  const foldAllowance = material.thicknessMm > 0.8 ? material.thicknessMm * 0.5 : 0;
  const tab = Math.min(16, Math.max(8, h * 0.45));
  const bev = Math.min(5, tab * 0.35);
  const flap = Math.min(20, Math.max(12, h * 0.48));
  const fb = Math.min(5, flap * 0.3);

  const hTop = h + foldAllowance;
  const dTop = d + foldAllowance;

  const outlinePoints: Point2D[] = [
    [0, -h],
    [w, -h],
    [w, 0],
    [w + bev, -tab],
    [w + h - bev, -tab],
    [w + h, 0],
    [w + h, d],
    [w + h - bev, d + tab],
    [w + bev, d + tab],
    [w, d],
    [w, d + hTop],
    [w, d + hTop + dTop],
    [w - fb, d + hTop + dTop + flap],
    [fb, d + hTop + dTop + flap],
    [0, d + hTop + dTop],
    [0, d + hTop],
    [0, d],
    [-bev, d + tab],
    [-h + bev, d + tab],
    [-h, d],
    [-h, 0],
    [-h + bev, -tab],
    [-bev, -tab],
    [0, 0],
  ];

  const cut = [cleanPolyline(outlinePoints, true)];

  const rawCreases: [Point2D, Point2D][] = [
    [
      [0, 0],
      [w, 0],
    ],
    [
      [0, d],
      [w, d],
    ],
    [
      [0, 0],
      [0, d],
    ],
    [
      [w, 0],
      [w, d],
    ],
    [
      [0, d + hTop],
      [w, d + hTop],
    ],
    [
      [0, d + hTop + dTop],
      [w, d + hTop + dTop],
    ],
    [
      [-h, 0],
      [0, 0],
    ],
    [
      [-h, d],
      [0, d],
    ],
    [
      [w, 0],
      [w + h, 0],
    ],
    [
      [w, d],
      [w + h, d],
    ],
  ];

  const crease: Segment2D[] = [];
  for (const [p1, p2] of rawCreases) {
    if (material.creaseMode === 'dashed') {
      crease.push(...subdivideDashedLine(p1, p2, material.creaseDashMm, material.creaseGapMm));
    } else {
      crease.push([p1[0], p1[1], p2[0], p2[1]]);
    }
  }

  const safeMarginMm = Math.max(8, material.safeMarginMm);
  const faces: Record<FaceKey, FaceRegion> = {
    top: {
      face: 'top',
      cx: w / 2,
      cy: d + hTop + dTop / 2,
      fw: w,
      fh: dTop,
      rotFaceRad: 0,
      safeMarginMm,
    },
    back: {
      face: 'back',
      cx: w / 2,
      cy: d + hTop / 2,
      fw: w,
      fh: hTop,
      rotFaceRad: 0,
      safeMarginMm,
    },
    front: {
      face: 'front',
      cx: w / 2,
      cy: -h / 2,
      fw: w,
      fh: h,
      rotFaceRad: Math.PI,
      safeMarginMm,
    },
    left: {
      face: 'left',
      cx: -h / 2,
      cy: d / 2,
      fw: d,
      fh: h,
      rotFaceRad: Math.PI / 2,
      safeMarginMm,
    },
    right: {
      face: 'right',
      cx: w + h / 2,
      cy: d / 2,
      fw: d,
      fh: h,
      rotFaceRad: -Math.PI / 2,
      safeMarginMm,
    },
  };

  return { cut, crease, faces };
}
