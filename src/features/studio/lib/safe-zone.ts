import type { FaceKey } from '@/lib/cad/types';
import type { StudioLayer } from '../types';

export interface FaceDimensionsMm {
  widthMm: number;
  heightMm: number;
}

export interface SafeZoneBoundsPct {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export const FACE_LABELS: Record<FaceKey, string> = {
  top: 'Tampa',
  front: 'Frente',
  back: 'Trás',
  right: 'Lat. Dir',
  left: 'Lat. Esq',
};

/**
 * Retorna as dimensões físicas em milímetros (`widthMm × heightMm`) da face selecionada.
 */
export function getFaceDimensionsMm(
  face: FaceKey,
  widthMm: number,
  depthMm: number,
  heightMm: number,
): FaceDimensionsMm {
  if (face === 'top') return { widthMm, heightMm: depthMm };
  if (face === 'front' || face === 'back') return { widthMm, heightMm };
  return { widthMm: depthMm, heightMm };
}

/**
 * Converte a margem de segurança (`safeMarginMm`) em limites percentuais (`0..100`) da face.
 */
export function getSafeZoneBoundsPct(
  faceWidthMm: number,
  faceHeightMm: number,
  safeMarginMm: number,
): SafeZoneBoundsPct {
  const marginXPct = Math.min(45, (safeMarginMm / Math.max(1, faceWidthMm)) * 100);
  const marginYPct = Math.min(45, (safeMarginMm / Math.max(1, faceHeightMm)) * 100);
  return {
    minX: Number(marginXPct.toFixed(2)),
    maxX: Number((100 - marginXPct).toFixed(2)),
    minY: Number(marginYPct.toFixed(2)),
    maxY: Number((100 - marginYPct).toFixed(2)),
  };
}

/**
 * Estima a largura e altura ocupadas pela camada em porcentagem da face (`widthPct`, `heightPct`).
 */
export function estimateLayerBoxPct(
  layer: StudioLayer,
  faceWidthMm: number,
  faceHeightMm: number,
): { widthPct: number; heightPct: number } {
  if (layer.kind === 'logo') {
    const pct = layer.sizePercent / 100;
    const maxW = faceWidthMm * pct;
    const maxH = faceHeightMm * pct;
    let dw = maxW;
    let dh = dw / Math.max(0.1, layer.aspect);
    if (dh > maxH) {
      dh = maxH;
      dw = dh * layer.aspect;
    }
    return {
      widthPct: Math.min(95, (dw / Math.max(1, faceWidthMm)) * 100),
      heightPct: Math.min(95, (dh / Math.max(1, faceHeightMm)) * 100),
    };
  }

  const lines = layer.text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const lineCount = Math.max(1, lines.length);
  const maxChars = Math.max(1, ...lines.map((l) => l.trim().length));
  const baseMm = Math.min(faceWidthMm, faceHeightMm) * 0.16 * (layer.sizePercent / 100);
  const estHeightMm = lineCount * baseMm * 1.15;
  const estWidthMm = Math.min(faceWidthMm * 0.86, maxChars * baseMm * 0.56);

  return {
    widthPct: Math.min(92, (estWidthMm / Math.max(1, faceWidthMm)) * 100),
    heightPct: Math.min(92, (estHeightMm / Math.max(1, faceHeightMm)) * 100),
  };
}

/**
 * Mantém a camada inteira dentro dos limites da Área Segura (Safe Zone).
 */
export function clampPositionToSafeZone(
  layer: StudioLayer,
  posXPercent: number,
  posYPercent: number,
  faceWidthMm: number,
  faceHeightMm: number,
  safeMarginMm: number,
): { posXPercent: number; posYPercent: number } {
  const bounds = getSafeZoneBoundsPct(faceWidthMm, faceHeightMm, safeMarginMm);
  const box = estimateLayerBoxPct(layer, faceWidthMm, faceHeightMm);

  const halfW = box.widthPct / 2;
  const halfH = box.heightPct / 2;

  const minAllowedX = bounds.minX + halfW;
  const maxAllowedX = bounds.maxX - halfW;
  const minAllowedY = bounds.minY + halfH;
  const maxAllowedY = bounds.maxY - halfH;

  const clampedX =
    minAllowedX >= maxAllowedX ? 50 : Math.max(minAllowedX, Math.min(maxAllowedX, posXPercent));
  const clampedY =
    minAllowedY >= maxAllowedY ? 50 : Math.max(minAllowedY, Math.min(maxAllowedY, posYPercent));

  return {
    posXPercent: Number(clampedX.toFixed(1)),
    posYPercent: Number(clampedY.toFixed(1)),
  };
}

export type QuickAlignPreset =
  | 'top'
  | 'center'
  | 'bottom'
  | 'left'
  | 'right'
  | 'centerX'
  | 'centerY';

/**
 * Calcula posição exata de alinhamento rápido dentro da Área Segura.
 */
export function getQuickAlignPosition(
  preset: QuickAlignPreset,
  layer: StudioLayer,
  faceWidthMm: number,
  faceHeightMm: number,
  safeMarginMm: number,
): { posXPercent: number; posYPercent: number } {
  if (preset === 'center') {
    return { posXPercent: 50, posYPercent: 50 };
  }

  if (preset === 'centerX') {
    return clampPositionToSafeZone(
      layer,
      50,
      layer.posYPercent,
      faceWidthMm,
      faceHeightMm,
      safeMarginMm,
    );
  }

  if (preset === 'centerY') {
    return clampPositionToSafeZone(
      layer,
      layer.posXPercent,
      50,
      faceWidthMm,
      faceHeightMm,
      safeMarginMm,
    );
  }

  const targetX = preset === 'left' ? 0 : preset === 'right' ? 100 : layer.posXPercent;
  const targetY = preset === 'top' ? 0 : preset === 'bottom' ? 100 : layer.posYPercent;

  return clampPositionToSafeZone(layer, targetX, targetY, faceWidthMm, faceHeightMm, safeMarginMm);
}
