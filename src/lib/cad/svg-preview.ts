import type { BoundingBox2D, Polyline2D, Segment2D } from './types';

export interface SvgPreviewInput {
  cut: readonly Polyline2D[];
  crease: readonly Segment2D[];
  engrave: readonly Polyline2D[];
  boundingBox: BoundingBox2D;
  usableSheetMm: { width: number; height: number };
}

/**
 * Gera prévia vetorial SVG fiel às coordenadas em milímetros do DXF (com Y invertido para tela).
 */
export function renderCadSvgPreview(input: SvgPreviewInput): string {
  const pad = 16;
  const maxW = Math.max(input.boundingBox.width, 10);
  const maxH = Math.max(input.boundingBox.height, 10);
  const viewW = maxW + pad * 2;
  const viewH = maxH + pad * 2;

  const toSvgY = (y: number) => viewH - pad - y;
  const toSvgX = (x: number) => x + pad;

  const polyToPath = (poly: Polyline2D): string => {
    if (poly.points.length < 2) return '';
    const cmds = poly.points.map(
      ([x, y], idx) => `${idx === 0 ? 'M' : 'L'}${toSvgX(x).toFixed(2)},${toSvgY(y).toFixed(2)}`,
    );
    if (poly.closed) cmds.push('Z');
    return cmds.join(' ');
  };

  const cutPaths = input.cut
    .map((p) => `<path d="${polyToPath(p)}" fill="none" stroke="#EF4444" stroke-width="1.1" />`)
    .join('');

  const creaseLines = input.crease
    .map(
      ([x1, y1, x2, y2]) =>
        `<line x1="${toSvgX(x1).toFixed(2)}" y1="${toSvgY(y1).toFixed(2)}" x2="${toSvgX(x2).toFixed(2)}" y2="${toSvgY(y2).toFixed(2)}" stroke="#3B82F6" stroke-width="0.9" stroke-dasharray="3,2" />`,
    )
    .join('');

  const engravePaths = input.engrave
    .map(
      (p) =>
        `<path d="${polyToPath(p)}" fill="rgba(21,128,61,0.16)" stroke="#15803D" stroke-width="0.7" />`,
    )
    .join('');

  const sheetRect = `<rect x="${pad}" y="${(viewH - pad - input.usableSheetMm.height).toFixed(2)}" width="${input.usableSheetMm.width}" height="${input.usableSheetMm.height}" fill="none" stroke="#D6CFC4" stroke-width="0.8" stroke-dasharray="5,4" />`;

  return `<svg viewBox="0 0 ${viewW.toFixed(1)} ${viewH.toFixed(1)}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Prévia vetorial DXF">${sheetRect}${cutPaths}${creaseLines}${engravePaths}</svg>`;
}
