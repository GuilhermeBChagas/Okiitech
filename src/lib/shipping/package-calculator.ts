import type { FlatPackDimensions } from './types';

export interface FlatPackItemInput {
  boundingBoxWidthMm: number;
  boundingBoxHeightMm: number;
  thicknessMm: number;
  qty: number;
  weightKg: number;
}

/**
 * Calcula dimensões e peso do pacote **desmontado (flat-pack)**
 * empilhando as chapas/moldes planificados pela espessura do material.
 */
export function calculateFlatPackPackage(items: readonly FlatPackItemInput[]): FlatPackDimensions {
  if (items.length === 0) {
    return {
      widthCm: 20,
      lengthCm: 25,
      heightCm: 2,
      weightKg: 0.15,
    };
  }

  let maxWidthMm = 0;
  let maxLengthMm = 0;
  let stackedThicknessMm = 0;
  let totalWeightKg = 0;

  for (const item of items) {
    const shortSide = Math.min(item.boundingBoxWidthMm, item.boundingBoxHeightMm);
    const longSide = Math.max(item.boundingBoxWidthMm, item.boundingBoxHeightMm);
    if (shortSide > maxWidthMm) maxWidthMm = shortSide;
    if (longSide > maxLengthMm) maxLengthMm = longSide;

    stackedThicknessMm += Math.max(0.4, item.thicknessMm) * Math.max(1, item.qty);
    totalWeightKg += Math.max(0, item.weightKg);
  }

  return {
    widthCm: Math.max(12, Math.ceil(maxWidthMm / 10) + 2),
    lengthCm: Math.max(16, Math.ceil(maxLengthMm / 10) + 2),
    heightCm: Math.max(2, Math.ceil(stackedThicknessMm / 10) + 1),
    weightKg: Number(Math.max(0.15, totalWeightKg).toFixed(3)),
  };
}
