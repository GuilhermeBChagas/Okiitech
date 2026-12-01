import { cleanPolyline } from '../geometry';
import type {
  CadValidationIssue,
  FaceKey,
  FaceRegion,
  LidStyle,
  MaterialSpec,
  Point2D,
  Polyline2D,
  Segment2D,
} from '../types';

export interface MdfModelOutput {
  cut: Polyline2D[];
  crease: Segment2D[];
  faces: Record<FaceKey, FaceRegion>;
  issues: CadValidationIssue[];
}

interface EdgeFingerConfig {
  enabled: boolean;
  count: number;
  startRecessed: boolean;
}

/**
 * Calcula número ímpar de segmentos *finger joint* adaptado ao comprimento e espessura do MDF.
 */
function computeFingerCount(lengthMm: number, thicknessMm: number): number {
  const targetPitch = Math.max(18, thicknessMm * 4.5);
  const raw = Math.floor(lengthMm / targetPitch) * 2 + 1;
  return Math.max(3, raw);
}

/**
 * Gera os vértices de uma aresta *finger joint* em sentido anti-horário (CCW).
 * - Normal interna aponta para dentro da peça: `(-uy, ux)`.
 * - Compensação de *kerf*:
 *   - Dente saliente (macho, `off = 0`) expande `+kerf/2` em cada flanco lateral.
 *   - Ranhura reentrante (fêmea, `off = depth`) contrai `-kerf/2` em cada flanco lateral.
 */
export function buildFingerEdge(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  depth: number,
  count: number,
  startRecessed: boolean,
  kerfMm: number,
): Point2D[] {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len <= 1e-4) return [];

  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const step = len / count;
  const halfKerf = Math.min(kerfMm / 2, step * 0.2);

  const pts: Point2D[] = [];
  for (let i = 0; i < count; i++) {
    const isRecessed = i % 2 === 0 ? startRecessed : !startRecessed;
    const off = isRecessed ? depth : 0;

    // Flanco inicial (i === 0 não desloca a quina externa)
    let startAlong = i * step;
    if (i > 0) {
      startAlong += isRecessed ? halfKerf : -halfKerf;
    }

    // Flanco final (i === count - 1 não desloca a quina externa)
    let endAlong = (i + 1) * step;
    if (i < count - 1) {
      endAlong += isRecessed ? -halfKerf : halfKerf;
    }

    pts.push(
      [x1 + ux * startAlong + nx * off, y1 + uy * startAlong + ny * off],
      [x1 + ux * endAlong + nx * off, y1 + uy * endAlong + ny * off],
    );
  }

  return pts;
}

function buildPanelPolyline(
  ox: number,
  oy: number,
  pw: number,
  ph: number,
  thicknessMm: number,
  kerfMm: number,
  edges: {
    bottom: EdgeFingerConfig;
    right: EdgeFingerConfig;
    top: EdgeFingerConfig;
    left: EdgeFingerConfig;
  },
): Polyline2D {
  const pts: Point2D[] = [];

  if (edges.bottom.enabled) {
    pts.push(
      ...buildFingerEdge(
        ox,
        oy,
        ox + pw,
        oy,
        thicknessMm,
        edges.bottom.count,
        edges.bottom.startRecessed,
        kerfMm,
      ),
    );
  } else {
    pts.push([ox, oy], [ox + pw, oy]);
  }

  if (edges.right.enabled) {
    pts.push(
      ...buildFingerEdge(
        ox + pw,
        oy,
        ox + pw,
        oy + ph,
        thicknessMm,
        edges.right.count,
        edges.right.startRecessed,
        kerfMm,
      ),
    );
  } else {
    pts.push([ox + pw, oy], [ox + pw, oy + ph]);
  }

  if (edges.top.enabled) {
    pts.push(
      ...buildFingerEdge(
        ox + pw,
        oy + ph,
        ox,
        oy + ph,
        thicknessMm,
        edges.top.count,
        edges.top.startRecessed,
        kerfMm,
      ),
    );
  } else {
    pts.push([ox + pw, oy + ph], [ox, oy + ph]);
  }

  if (edges.left.enabled) {
    pts.push(
      ...buildFingerEdge(
        ox,
        oy + ph,
        ox,
        oy,
        thicknessMm,
        edges.left.count,
        edges.left.startRecessed,
        kerfMm,
      ),
    );
  } else {
    pts.push([ox, oy + ph], [ox, oy]);
  }

  return cleanPolyline(pts, true);
}

/**
 * Gera o molde planificado da **Caixa Rígida Encaixe Laser** (MDF 3 mm ou 6 mm).
 * - 5 paredes com encaixes *finger joint* complementares (macho/fêmea) + tampa (`flat` ou `inset`).
 * - Compensação automática de *kerf* (`material.kerfMm`) e espessura (`material.thicknessMm`).
 * - Zero arestas compartilhadas/duplicadas entre peças.
 */
export function buildMdfFingerJointModel(
  widthMm: number,
  depthMm: number,
  heightMm: number,
  material: MaterialSpec,
  lidStyle: LidStyle = 'flat',
): MdfModelOutput {
  const w = widthMm;
  const d = depthMm;
  const h = heightMm;
  const t = material.thicknessMm;
  const kerf = material.kerfMm;
  const gap = Math.max(8, t * 2);

  const nw = computeFingerCount(w, t);
  const nd = computeFingerCount(d, t);
  const nh = computeFingerCount(h, t);

  const cut: Polyline2D[] = [];
  const issues: CadValidationIssue[] = [];

  // 1. Fundo (Base) — reentrâncias nos 4 lados para receber dentes das paredes
  cut.push(
    buildPanelPolyline(0, 0, w, d, t, kerf, {
      bottom: { enabled: true, count: nw, startRecessed: false },
      right: { enabled: true, count: nd, startRecessed: false },
      top: { enabled: true, count: nw, startRecessed: false },
      left: { enabled: true, count: nd, startRecessed: false },
    }),
  );

  // 2. Tampa externa (lisa)
  const lidX = w + gap;
  cut.push(
    cleanPolyline(
      [
        [lidX, 0],
        [lidX + w, 0],
        [lidX + w, d],
        [lidX, d],
      ],
      true,
    ),
  );

  // 3. Parede Frente e Parede Trás
  const row2Y = d + gap;
  const fbEdges = {
    bottom: { enabled: true, count: nw, startRecessed: true },
    right: { enabled: true, count: nh, startRecessed: false },
    top: { enabled: false, count: 1, startRecessed: false },
    left: { enabled: true, count: nh, startRecessed: false },
  };
  cut.push(buildPanelPolyline(0, row2Y, w, h, t, kerf, fbEdges));
  cut.push(buildPanelPolyline(w + gap, row2Y, w, h, t, kerf, fbEdges));

  // 4. Lateral Esquerda e Lateral Direita
  const row3Y = row2Y + h + gap;
  const lrEdges = {
    bottom: { enabled: true, count: nd, startRecessed: true },
    right: { enabled: true, count: nh, startRecessed: true },
    top: { enabled: false, count: 1, startRecessed: false },
    left: { enabled: true, count: nh, startRecessed: true },
  };
  cut.push(buildPanelPolyline(0, row3Y, d, h, t, kerf, lrEdges));
  cut.push(buildPanelPolyline(d + gap, row3Y, d, h, t, kerf, lrEdges));

  // 5. Trava interna opcional da tampa (lidStyle === 'inset')
  if (lidStyle === 'inset') {
    const clearance = 0.3;
    const insetW = w - 2 * t - clearance;
    const insetD = d - 2 * t - clearance;
    if (insetW < 15 || insetD < 15) {
      issues.push({
        code: 'INVALID_INSET_LID_DIMENSIONS',
        severity: 'error',
        message: 'Dimensões muito pequenas para tampa com trava interna (inset).',
      });
    } else {
      const insetX = 2 * d + 2 * gap;
      cut.push(
        cleanPolyline(
          [
            [insetX, row3Y],
            [insetX + insetW, row3Y],
            [insetX + insetW, row3Y + insetD],
            [insetX, row3Y + insetD],
          ],
          true,
        ),
      );
    }
  }

  const safeMarginMm = Math.max(material.safeMarginMm, t >= 6 ? 14 : 10);
  const faces: Record<FaceKey, FaceRegion> = {
    top: {
      face: 'top',
      cx: lidX + w / 2,
      cy: d / 2,
      fw: w,
      fh: d,
      rotFaceRad: 0,
      safeMarginMm,
    },
    front: {
      face: 'front',
      cx: w / 2,
      cy: row2Y + h / 2,
      fw: w,
      fh: h,
      rotFaceRad: 0,
      safeMarginMm,
    },
    back: {
      face: 'back',
      cx: w + gap + w / 2,
      cy: row2Y + h / 2,
      fw: w,
      fh: h,
      rotFaceRad: 0,
      safeMarginMm,
    },
    left: {
      face: 'left',
      cx: d / 2,
      cy: row3Y + h / 2,
      fw: d,
      fh: h,
      rotFaceRad: 0,
      safeMarginMm,
    },
    right: {
      face: 'right',
      cx: d + gap + d / 2,
      cy: row3Y + h / 2,
      fw: d,
      fh: h,
      rotFaceRad: 0,
      safeMarginMm,
    },
  };

  return { cut, crease: [], faces, issues };
}
