import { DEFAULT_PRICING_SETTINGS, type PricingSettings, QUANTITY_DISCOUNTS } from '@/config/app';
import type { BoundingBox2D, CadLayerLengths, MaterialSpec } from './cad/types';

export interface QuoteInput {
  material: MaterialSpec;
  boundingBoxMm: BoundingBox2D;
  lengthsMm: CadLayerLengths;
  qty: number;
  settings?: PricingSettings;
}

export interface QuoteResult {
  areaM2: number;
  laserTimeMin: number;
  unitCostBrl: number;
  unitPriceBrl: number;
  totalBrl: number;
  discountFactor: number;
  discountLabel: string;
  weightKg: number;
  isBelowMinQty: boolean;
}

/**
 * Calcula preço unitário, total com desconto progressivo e peso desmontado (frete)
 * seguindo a fórmula oficial do §5.4 do PRD.
 */
export function calculateQuote(input: QuoteInput): QuoteResult {
  const cfg = input.settings ?? DEFAULT_PRICING_SETTINGS;
  const areaM2 = (input.boundingBoxMm.width * input.boundingBoxMm.height) / 1_000_000;

  // Tempo estimado de laser (corte na velocidade do material + vinco/gravação proporcional)
  const cutSec = input.lengthsMm.cutMm / Math.max(1, input.material.laserSpeedMmS);
  const creaseSec = input.lengthsMm.creaseMm / Math.max(1, input.material.laserSpeedMmS * 1.4);
  const engraveSec = input.lengthsMm.engraveMm / 120;
  const laserTimeMin = (cutSec + creaseSec + engraveSec) / 60;

  const tier =
    QUANTITY_DISCOUNTS.find((t) => input.qty >= t.minQty) ??
    QUANTITY_DISCOUNTS[QUANTITY_DISCOUNTS.length - 1]!;

  const unitCostBrl =
    areaM2 * input.material.costPerM2 * 1.25 + laserTimeMin * cfg.laserCostPerMinBrl;

  const rawUnitPrice = unitCostBrl * cfg.defaultMarginMultiplier * tier.factor;
  const unitPriceBrl = Number(Math.max(input.material.minUnitPrice, rawUnitPrice).toFixed(2));
  const totalBrl = Number((unitPriceBrl * input.qty).toFixed(2));
  const weightKg = Number(
    (areaM2 * input.material.weightKgM2 * input.qty + cfg.packagingWeightKg).toFixed(3),
  );

  return {
    areaM2: Number(areaM2.toFixed(4)),
    laserTimeMin: Number(laserTimeMin.toFixed(2)),
    unitCostBrl: Number(unitCostBrl.toFixed(2)),
    unitPriceBrl,
    totalBrl,
    discountFactor: tier.factor,
    discountLabel: tier.label,
    weightKg,
    isBelowMinQty: input.qty < input.material.minQty,
  };
}
