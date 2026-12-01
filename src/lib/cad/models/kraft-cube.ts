import { cleanPolyline, subdivideDashedLine } from '../geometry';
import type { FaceKey, FaceRegion, MaterialSpec, Point2D, Segment2D } from '../types';
import type { FoldModelOutput } from './kraft-hinged';

/**
 * Gera o molde planificado da **Caixa Presente Cubo** (Kraft 300g / Papelão Micro-ondulado).
 * Possui abas laterais travantes na tampa superior e proporção reforçada para brindes/velas.
 */
export function buildKraftCubeModel(
  widthMm: number,
  depthMm: number,
  heightMm: number,
  material: MaterialSpec,
): FoldModelOutput {
  const w = widthMm;
  const d = depthMm;
  const h = heightMm;
  const foldAllowance = material.thicknessMm > 0.8 ? material.thicknessMm * 0.5 : 0;

  // Abas inferiores de colagem/travamento e abas da tampa superior
  const sideTab = Math.min(18, Math.max(10, Math.min(w, h) * 0.42));
  const bev = Math.min(4.5, sideTab * 0.3);
  const lidFlap = Math.min(22, Math.max(12, h * 0.45));
  const dustEar = Math.min(14, Math.max(8, d * 0.28));

  const hBack = h + foldAllowance;
  const dTop = d + foldAllowance;
  const topStartY = d + hBack;
  const topEndY = topStartY + dTop;

  const outlinePoints: Point2D[] = [
    [0, -h],
    [w, -h],
    [w, 0],
    [w + bev, -sideTab],
    [w + h - bev, -sideTab],
    [w + h, 0],
    [w + h, d],
    [w + h - bev, d + sideTab],
    [w + bev, d + sideTab],
    [w, d],
    [w, topStartY],
    // Orelha de poeira direita da tampa
    [w + dustEar, topStartY + bev],
    [w + dustEar, topEndY - bev],
    [w, topEndY],
    // Lingueta frontal de encaixe
    [w - bev, topEndY + lidFlap],
    [bev, topEndY + lidFlap],
    [0, topEndY],
    // Orelha de poeira esquerda da tampa
    [-dustEar, topEndY - bev],
    [-dustEar, topStartY + bev],
    [0, topStartY],
    [0, d],
    [-bev, d + sideTab],
    [-h + bev, d + sideTab],
    [-h, d],
    [-h, 0],
    [-h + bev, -sideTab],
    [-bev, -sideTab],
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
      [0, topStartY],
      [w, topStartY],
    ],
    [
      [0, topEndY],
      [w, topEndY],
    ],
    [
      [0, topStartY],
      [0, topEndY],
    ],
    [
      [w, topStartY],
      [w, topEndY],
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
      cy: topStartY + dTop / 2,
      fw: w,
      fh: dTop,
      rotFaceRad: 0,
      safeMarginMm,
    },
    back: {
      face: 'back',
      cx: w / 2,
      cy: d + hBack / 2,
      fw: w,
      fh: hBack,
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
