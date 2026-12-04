import { writeDxfR12 } from './dxf-r12-writer';
import { computeBoundingBox } from './geometry';
import type { BoundingBox2D, CadDesignResult, Point2D, Polyline2D, Segment2D } from './types';

/** Modo de distribuição do MDF: peça a peça (máx. aproveitamento) ou caixa completa em bloco. */
export type NestMdfMode = 'by_part' | 'by_box';

/** Rótulos das peças do MDF na ordem em que `buildMdfFingerJointModel` emite os contornos. */
const MDF_PANEL_LABELS = ['Fundo', 'Tampa', 'Frente', 'Trás', 'Lat. Esq', 'Lat. Dir', 'Trava'];

/** Item de pedido já convertido em desenho CAD (entrada do nesting). */
export interface NestSourceItem {
  orderItemId: string;
  orderId: number;
  /** Rótulo legível (ex.: `#12 Caixa Rígida 150×110×70`). */
  label: string;
  design: CadDesignResult;
  qty: number;
}

/** Peça posicionável: geometria normalizada com o canto inferior-esquerdo em `(0, 0)`. */
export interface NestablePart {
  id: string;
  orderItemId: string;
  orderId: number;
  label: string;
  kind: 'box' | 'panel';
  widthMm: number;
  heightMm: number;
  cut: Polyline2D[];
  crease: Segment2D[];
  engrave: Polyline2D[];
}

/** Configuração da chapa (todas as medidas em mm). */
export interface NestSheetConfig {
  widthMm: number;
  heightMm: number;
  marginMm: number;
  gapMm: number;
}

/** Posição final de uma peça na chapa (canto inferior-esquerdo, após eventual rotação 90°). */
export interface NestPlacement {
  partId: string;
  orderItemId: string;
  orderId: number;
  label: string;
  kind: 'box' | 'panel';
  x: number;
  y: number;
  widthMm: number;
  heightMm: number;
  rotated90: boolean;
}

export interface NestedSheet {
  /** Índice da chapa iniciando em `1`. */
  index: number;
  placements: NestPlacement[];
  /** Área ocupada pelos retângulos das peças (mm²). */
  usedAreaMm2: number;
  /** Aproveitamento da área útil da chapa (0–100). */
  utilizationPct: number;
}

export interface NestUnplaced {
  partId: string;
  label: string;
  reason: string;
}

export interface NestResult {
  sheets: NestedSheet[];
  unplaced: NestUnplaced[];
  /** Aproveitamento médio ponderado considerando todas as chapas usadas. */
  totalUtilizationPct: number;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface PackedPart {
  part: NestablePart;
  x: number;
  y: number;
  w: number;
  h: number;
  rotated: boolean;
}

const EPS = 1e-6;

function polylinesBoundingBox(
  cut: readonly Polyline2D[],
  engrave: readonly Polyline2D[],
  crease: readonly Segment2D[],
): BoundingBox2D {
  return computeBoundingBox([...cut, ...engrave], crease);
}

function translatePoint(p: Point2D, dx: number, dy: number): Point2D {
  return [p[0] + dx, p[1] + dy];
}

function shiftPolylines(list: readonly Polyline2D[], dx: number, dy: number): Polyline2D[] {
  return list.map((poly) => ({
    closed: poly.closed,
    points: poly.points.map((p) => translatePoint(p, dx, dy)),
  }));
}

function shiftSegments(list: readonly Segment2D[], dx: number, dy: number): Segment2D[] {
  return list.map((s) => [s[0] + dx, s[1] + dy, s[2] + dx, s[3] + dy] as const);
}

function bboxOf(poly: Polyline2D): BoundingBox2D {
  return computeBoundingBox([poly]);
}

/**
 * Converte um item (com `qty`) em peças posicionáveis.
 * - `by_box`/Kraft/Papelão: uma peça por unidade (molde planificado completo).
 * - `by_part` (MDF): cada contorno de corte vira uma peça; gravações são acopladas ao painel
 *   que contém seu centro, preservando a posição relativa na face.
 */
export function extractNestableParts(item: NestSourceItem, mdfMode: NestMdfMode): NestablePart[] {
  const { design } = item;
  const parts: NestablePart[] = [];
  const isMdf = design.material.cadType === 'finger_joint';
  const copies = Math.max(1, Math.floor(item.qty));

  if (!isMdf || mdfMode === 'by_box') {
    const box = polylinesBoundingBox(
      design.layers.cut,
      design.layers.engrave,
      design.layers.crease,
    );
    for (let copy = 0; copy < copies; copy++) {
      parts.push({
        id: `${item.orderItemId}:${copy}:box`,
        orderItemId: item.orderItemId,
        orderId: item.orderId,
        label: item.label,
        kind: 'box',
        widthMm: box.width,
        heightMm: box.height,
        cut: shiftPolylines(design.layers.cut, -box.minX, -box.minY),
        crease: shiftSegments(design.layers.crease, -box.minX, -box.minY),
        engrave: shiftPolylines(design.layers.engrave, -box.minX, -box.minY),
      });
    }
    return parts;
  }

  const panelBoxes = design.layers.cut.map(bboxOf);
  const assigned: Polyline2D[][] = panelBoxes.map(() => []);

  for (const poly of design.layers.engrave) {
    const b = bboxOf(poly);
    const cx = (b.minX + b.maxX) / 2;
    const cy = (b.minY + b.maxY) / 2;
    let target = panelBoxes.findIndex(
      (pb) =>
        cx >= pb.minX - EPS && cx <= pb.maxX + EPS && cy >= pb.minY - EPS && cy <= pb.maxY + EPS,
    );
    if (target < 0) {
      let best = Number.POSITIVE_INFINITY;
      panelBoxes.forEach((pb, idx) => {
        const d = Math.hypot((pb.minX + pb.maxX) / 2 - cx, (pb.minY + pb.maxY) / 2 - cy);
        if (d < best) {
          best = d;
          target = idx;
        }
      });
    }
    if (target >= 0) assigned[target]!.push(poly);
  }

  for (let copy = 0; copy < copies; copy++) {
    design.layers.cut.forEach((cutPoly, idx) => {
      const pb = panelBoxes[idx]!;
      const panelLabel = MDF_PANEL_LABELS[idx] ?? `Peça ${idx + 1}`;
      parts.push({
        id: `${item.orderItemId}:${copy}:${idx}`,
        orderItemId: item.orderItemId,
        orderId: item.orderId,
        label: `${item.label} — ${panelLabel}`,
        kind: 'panel',
        widthMm: pb.width,
        heightMm: pb.height,
        cut: shiftPolylines([cutPoly], -pb.minX, -pb.minY),
        crease: [],
        engrave: shiftPolylines(assigned[idx]!, -pb.minX, -pb.minY),
      });
    });
  }

  return parts;
}

/** Bin MaxRects com heurística Best Short Side Fit (BSSF). */
class MaxRectsBin {
  private free: Rect[];

  constructor(
    private readonly binW: number,
    private readonly binH: number,
  ) {
    this.free = [{ x: 0, y: 0, w: binW, h: binH }];
  }

  /** Encontra a melhor posição (menor sobra no lado curto) sem inserir. */
  find(
    w: number,
    h: number,
  ): {
    x: number;
    y: number;
    w: number;
    h: number;
    rotated: boolean;
    short: number;
    long: number;
  } | null {
    let best: {
      x: number;
      y: number;
      w: number;
      h: number;
      rotated: boolean;
      short: number;
      long: number;
    } | null = null;

    const consider = (pw: number, ph: number, rotated: boolean) => {
      for (const fr of this.free) {
        if (pw <= fr.w + EPS && ph <= fr.h + EPS) {
          const leftoverW = fr.w - pw;
          const leftoverH = fr.h - ph;
          const short = Math.min(leftoverW, leftoverH);
          const long = Math.max(leftoverW, leftoverH);
          if (
            !best ||
            short < best.short - EPS ||
            (Math.abs(short - best.short) <= EPS && long < best.long)
          ) {
            best = { x: fr.x, y: fr.y, w: pw, h: ph, rotated, short, long };
          }
        }
      }
    };

    consider(w, h, false);
    if (Math.abs(w - h) > EPS) consider(h, w, true);
    return best;
  }

  /** Marca a área como ocupada e atualiza retângulos livres. */
  commit(used: Rect): void {
    const next: Rect[] = [];
    for (const fr of this.free) {
      if (
        used.x >= fr.x + fr.w - EPS ||
        used.x + used.w <= fr.x + EPS ||
        used.y >= fr.y + fr.h - EPS ||
        used.y + used.h <= fr.y + EPS
      ) {
        next.push(fr);
        continue;
      }
      if (used.x > fr.x + EPS) {
        next.push({ x: fr.x, y: fr.y, w: used.x - fr.x, h: fr.h });
      }
      if (used.x + used.w < fr.x + fr.w - EPS) {
        next.push({ x: used.x + used.w, y: fr.y, w: fr.x + fr.w - (used.x + used.w), h: fr.h });
      }
      if (used.y > fr.y + EPS) {
        next.push({ x: fr.x, y: fr.y, w: fr.w, h: used.y - fr.y });
      }
      if (used.y + used.h < fr.y + fr.h - EPS) {
        next.push({ x: fr.x, y: used.y + used.h, w: fr.w, h: fr.y + fr.h - (used.y + used.h) });
      }
    }

    this.free = next.filter(
      (a, i) =>
        !next.some(
          (b, j) =>
            i !== j &&
            a.x >= b.x - EPS &&
            a.y >= b.y - EPS &&
            a.x + a.w <= b.x + b.w + EPS &&
            a.y + a.h <= b.y + b.h + EPS &&
            (i > j || a.x !== b.x || a.y !== b.y || a.w !== b.w || a.h !== b.h),
        ),
    );
  }

  get width(): number {
    return this.binW;
  }

  get height(): number {
    return this.binH;
  }
}

type Ordering = (a: NestablePart, b: NestablePart) => number;

const ORDERINGS: readonly Ordering[] = [
  (a, b) => b.widthMm * b.heightMm - a.widthMm * a.heightMm,
  (a, b) => Math.max(b.widthMm, b.heightMm) - Math.max(a.widthMm, a.heightMm),
  (a, b) => b.widthMm - a.widthMm,
  (a, b) => b.heightMm - a.heightMm,
];

function packWithOrdering(
  parts: readonly NestablePart[],
  cfg: NestSheetConfig,
  usableW: number,
  usableH: number,
): { bins: PackedPart[][]; unplaced: NestUnplaced[] } {
  const bins: { bin: MaxRectsBin; placed: PackedPart[] }[] = [];
  const unplaced: NestUnplaced[] = [];
  const gap = cfg.gapMm;

  for (const part of parts) {
    const pw = part.widthMm + gap;
    const ph = part.heightMm + gap;
    // Cada peça ocupa `gap` extra; o bin é ampliado por `gap` para que a última peça encoste na margem.
    const fitsAlone =
      (pw <= usableW + gap + EPS && ph <= usableH + gap + EPS) ||
      (ph <= usableW + gap + EPS && pw <= usableH + gap + EPS);

    if (!fitsAlone) {
      unplaced.push({
        partId: part.id,
        label: part.label,
        reason: `Peça ${part.widthMm.toFixed(0)}×${part.heightMm.toFixed(0)} mm não cabe na área útil ${usableW.toFixed(0)}×${usableH.toFixed(0)} mm.`,
      });
      continue;
    }

    let placedInBin = false;
    for (const entry of bins) {
      const found = entry.bin.find(pw, ph);
      if (found) {
        entry.bin.commit({ x: found.x, y: found.y, w: found.w, h: found.h });
        entry.placed.push({
          part,
          x: found.x,
          y: found.y,
          w: found.rotated ? part.heightMm : part.widthMm,
          h: found.rotated ? part.widthMm : part.heightMm,
          rotated: found.rotated,
        });
        placedInBin = true;
        break;
      }
    }

    if (!placedInBin) {
      const bin = new MaxRectsBin(usableW + gap, usableH + gap);
      const found = bin.find(pw, ph);
      if (!found) {
        unplaced.push({
          partId: part.id,
          label: part.label,
          reason: 'Não foi possível posicionar a peça na chapa.',
        });
        continue;
      }
      bin.commit({ x: found.x, y: found.y, w: found.w, h: found.h });
      bins.push({
        bin,
        placed: [
          {
            part,
            x: found.x,
            y: found.y,
            w: found.rotated ? part.heightMm : part.widthMm,
            h: found.rotated ? part.widthMm : part.heightMm,
            rotated: found.rotated,
          },
        ],
      });
    }
  }

  return { bins: bins.map((b) => b.placed), unplaced };
}

/**
 * Distribui as peças em chapas usando **MaxRects (BSSF)** com rotação de 90°, testando múltiplas
 * ordenações e escolhendo a que usa menos chapas (desempate: maior aproveitamento).
 * Respeita `marginMm` nas bordas e `gapMm` entre peças. O aproveitamento é calculado pelos
 * retângulos delimitadores das peças (estimativa conservadora do consumo de material).
 */
export function nestParts(parts: readonly NestablePart[], cfg: NestSheetConfig): NestResult {
  const usableW = cfg.widthMm - 2 * cfg.marginMm;
  const usableH = cfg.heightMm - 2 * cfg.marginMm;

  if (usableW <= 0 || usableH <= 0) {
    return {
      sheets: [],
      unplaced: parts.map((p) => ({
        partId: p.id,
        label: p.label,
        reason: 'Margem maior que a chapa: área útil inválida.',
      })),
      totalUtilizationPct: 0,
    };
  }

  let bestBins: PackedPart[][] | null = null;
  let bestUnplaced: NestUnplaced[] = [];
  let bestUsed = -1;

  for (const ordering of ORDERINGS) {
    const sorted = [...parts].sort(ordering);
    const { bins, unplaced } = packWithOrdering(sorted, cfg, usableW, usableH);
    const usedArea = bins.reduce((acc, bin) => acc + bin.reduce((s, p) => s + p.w * p.h, 0), 0);
    const better =
      bestBins === null ||
      unplaced.length < bestUnplaced.length ||
      (unplaced.length === bestUnplaced.length &&
        (bins.length < bestBins.length ||
          (bins.length === bestBins.length && usedArea > bestUsed)));
    if (better) {
      bestBins = bins;
      bestUnplaced = unplaced;
      bestUsed = usedArea;
    }
  }

  const usableArea = usableW * usableH;
  const sheets: NestedSheet[] = (bestBins ?? []).map((bin, idx) => {
    const usedAreaMm2 = bin.reduce((s, p) => s + p.w * p.h, 0);
    return {
      index: idx + 1,
      usedAreaMm2: Number(usedAreaMm2.toFixed(2)),
      utilizationPct: Number(Math.min(100, (usedAreaMm2 / usableArea) * 100).toFixed(2)),
      placements: bin.map((p) => ({
        partId: p.part.id,
        orderItemId: p.part.orderItemId,
        orderId: p.part.orderId,
        label: p.part.label,
        kind: p.part.kind,
        x: Number((p.x + cfg.marginMm).toFixed(3)),
        y: Number((p.y + cfg.marginMm).toFixed(3)),
        widthMm: Number(p.w.toFixed(3)),
        heightMm: Number(p.h.toFixed(3)),
        rotated90: p.rotated,
      })),
    };
  });

  const totalUsed = sheets.reduce((s, sh) => s + sh.usedAreaMm2, 0);
  const totalUtilizationPct =
    sheets.length > 0 ? Number(((totalUsed / (usableArea * sheets.length)) * 100).toFixed(2)) : 0;

  return { sheets, unplaced: bestUnplaced, totalUtilizationPct };
}

/** Gira um ponto `90°` anti-horário e reposiciona para manter `minX = 0` (largura vira altura). */
function rotateIntoBox(p: Point2D, originalHeight: number): Point2D {
  return [originalHeight - p[1], p[0]];
}

/**
 * Monta a geometria combinada (`CORTE`, `VINCO`, `GRAVACAO`) de uma chapa, aplicando rotação e
 * translação de cada peça posicionada.
 */
export function buildSheetGeometry(
  sheet: NestedSheet,
  partsById: ReadonlyMap<string, NestablePart>,
): { cut: Polyline2D[]; crease: Segment2D[]; engrave: Polyline2D[] } {
  const cut: Polyline2D[] = [];
  const crease: Segment2D[] = [];
  const engrave: Polyline2D[] = [];

  for (const placement of sheet.placements) {
    const part = partsById.get(placement.partId);
    if (!part) continue;

    const mapPoint = (p: Point2D): Point2D => {
      const base = placement.rotated90 ? rotateIntoBox(p, part.heightMm) : p;
      return [base[0] + placement.x, base[1] + placement.y];
    };

    for (const poly of part.cut) {
      cut.push({ closed: poly.closed, points: poly.points.map(mapPoint) });
    }
    for (const poly of part.engrave) {
      engrave.push({ closed: poly.closed, points: poly.points.map(mapPoint) });
    }
    for (const seg of part.crease) {
      const a = mapPoint([seg[0], seg[1]]);
      const b = mapPoint([seg[2], seg[3]]);
      crease.push([a[0], a[1], b[0], b[1]]);
    }
  }

  return { cut, crease, engrave };
}

/**
 * Gera o `.DXF` R12 unificado (SmartCarve) de uma chapa com todas as peças posicionadas.
 * Mantém a ordem obrigatória de camadas `GRAVACAO → VINCO → CORTE`.
 */
export function buildSheetUnifiedDxf(
  sheet: NestedSheet,
  partsById: ReadonlyMap<string, NestablePart>,
): string {
  const geometry = buildSheetGeometry(sheet, partsById);
  const boundingBox = computeBoundingBox([...geometry.cut, ...geometry.engrave], geometry.crease);
  return writeDxfR12({ ...geometry, boundingBox });
}
