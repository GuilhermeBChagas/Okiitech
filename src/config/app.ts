import type { BoxModelSlug, MaterialSpec, SheetConfig } from '@/lib/cad/types';

/**
 * Configurações físicas padrão da oficina e máquina a laser CO₂ (SmartCarve).
 * Todos os valores operam em milímetros (`mm`), kg e BRL.
 */
export const DEFAULT_SHEET_SETTINGS: SheetConfig = {
  paperSheetWidthMm: 660,
  paperSheetHeightMm: 960,
  paperMarginMm: 10,
  mdfMaxWidthMm: 640,
  mdfMaxHeightMm: 940,
  minTextHeightMm: 3.5,
};

export interface PricingSettings {
  laserCostPerMinBrl: number;
  defaultMarginMultiplier: number;
  packagingWeightKg: number;
}

export const DEFAULT_PRICING_SETTINGS: PricingSettings = {
  laserCostPerMinBrl: 1.85,
  defaultMarginMultiplier: 2.45,
  packagingWeightKg: 0.15,
};

export interface QuantityDiscountTier {
  minQty: number;
  factor: number;
  label: string;
}

export const QUANTITY_DISCOUNTS: readonly QuantityDiscountTier[] = [
  { minQty: 100, factor: 0.75, label: '-25%' },
  { minQty: 50, factor: 0.82, label: '-18%' },
  { minQty: 25, factor: 0.88, label: '-12%' },
  { minQty: 1, factor: 1.0, label: 'Padrão' },
];

/**
 * Materiais iniciais conforme tabela §3.2 do PRD.
 */
export const DEFAULT_MATERIALS: readonly MaterialSpec[] = [
  {
    code: 'kraft',
    name: 'Papel Kraft 300g',
    cadType: 'fold',
    thicknessMm: 0.4,
    kerfMm: 0.15,
    creaseMode: 'continuous',
    creaseDashMm: 3,
    creaseGapMm: 2,
    minQty: 10,
    costPerM2: 9.5,
    weightKgM2: 0.3,
    laserSpeedMmS: 35,
    minUnitPrice: 2.9,
    safeMarginMm: 8,
    swatchHex: '#B98B5A',
    burnHex: '#3B200C',
    active: true,
  },
  {
    code: 'papelao',
    name: 'Papelão Micro-ondulado Branco',
    cadType: 'fold',
    thicknessMm: 1.5,
    kerfMm: 0.15,
    creaseMode: 'continuous',
    creaseDashMm: 3,
    creaseGapMm: 2,
    minQty: 10,
    costPerM2: 14.0,
    weightKgM2: 0.48,
    laserSpeedMmS: 28,
    minUnitPrice: 3.4,
    safeMarginMm: 8,
    swatchHex: '#F9F8F6',
    burnHex: '#2C1D11',
    active: true,
  },
  {
    code: 'mdf-3-cru',
    name: 'MDF 3mm Cru',
    cadType: 'finger_joint',
    thicknessMm: 3.0,
    kerfMm: 0.15,
    creaseMode: 'continuous',
    creaseDashMm: 3,
    creaseGapMm: 2,
    minQty: 1,
    costPerM2: 38.0,
    weightKgM2: 2.3,
    laserSpeedMmS: 14,
    minUnitPrice: 8.9,
    safeMarginMm: 10,
    swatchHex: '#D8B78E',
    burnHex: '#331A08',
    active: true,
  },
  {
    code: 'mdf-3-branco',
    name: 'MDF 3mm Branco',
    cadType: 'finger_joint',
    thicknessMm: 3.0,
    kerfMm: 0.15,
    creaseMode: 'continuous',
    creaseDashMm: 3,
    creaseGapMm: 2,
    minQty: 1,
    costPerM2: 46.0,
    weightKgM2: 2.4,
    laserSpeedMmS: 14,
    minUnitPrice: 9.9,
    safeMarginMm: 10,
    swatchHex: '#F3F0EA',
    burnHex: '#3D220D',
    active: true,
  },
  {
    code: 'mdf-6-cru',
    name: 'MDF 6mm Cru',
    cadType: 'finger_joint',
    thicknessMm: 6.0,
    kerfMm: 0.15,
    creaseMode: 'continuous',
    creaseDashMm: 3,
    creaseGapMm: 2,
    minQty: 1,
    costPerM2: 68.0,
    weightKgM2: 4.6,
    laserSpeedMmS: 9,
    minUnitPrice: 14.9,
    safeMarginMm: 14,
    swatchHex: '#C8A377',
    burnHex: '#2C1506',
    active: true,
  },
  {
    code: 'mdf-6-branco',
    name: 'MDF 6mm Branco',
    cadType: 'finger_joint',
    thicknessMm: 6.0,
    kerfMm: 0.15,
    creaseMode: 'continuous',
    creaseDashMm: 3,
    creaseGapMm: 2,
    minQty: 1,
    costPerM2: 78.0,
    weightKgM2: 4.7,
    laserSpeedMmS: 9,
    minUnitPrice: 16.9,
    safeMarginMm: 14,
    swatchHex: '#EBE7DF',
    burnHex: '#3A1E0A',
    active: true,
  },
];

export interface BoxModelDefinition {
  slug: BoxModelSlug;
  name: string;
  description: string;
  supportedCadTypes: readonly ('fold' | 'finger_joint')[];
  defaultMaterialCode: string;
  defaultDimensionsCm: {
    width: number;
    depth: number;
    height: number;
  };
  startingPriceBrl: number;
}

export const BOX_MODELS: readonly BoxModelDefinition[] = [
  {
    slug: 'tampa-articulada',
    name: 'Caixa Tampa Articulada',
    description:
      'Dobras precisas com vinco a laser, abas laterais chanfradas e lingueta frontal de fechamento.',
    supportedCadTypes: ['fold'],
    defaultMaterialCode: 'kraft',
    defaultDimensionsCm: { width: 12, depth: 9, height: 6 },
    startingPriceBrl: 2.9,
  },
  {
    slug: 'presente-cubo',
    name: 'Caixa Presente Cubo',
    description:
      'Formato compacto ideal para velas, canecas, lembrancinhas e brindes corporativos.',
    supportedCadTypes: ['fold'],
    defaultMaterialCode: 'kraft',
    defaultDimensionsCm: { width: 10, depth: 10, height: 10 },
    startingPriceBrl: 3.4,
  },
  {
    slug: 'rigida-mdf',
    name: 'Caixa Rígida Encaixe Laser',
    description:
      '5 paredes em MDF 3 mm ou 6 mm com encaixes finger joint compensados por kerf + tampa.',
    supportedCadTypes: ['finger_joint'],
    defaultMaterialCode: 'mdf-3-branco',
    defaultDimensionsCm: { width: 15, depth: 11, height: 7 },
    startingPriceBrl: 9.9,
  },
];

/**
 * Retorna a especificação padrão de um material pelo código.
 */
export function getMaterialByCode(code: string): MaterialSpec | undefined {
  return DEFAULT_MATERIALS.find((m) => m.code === code);
}

/**
 * Retorna a definição de um modelo pelo slug.
 */
export function getBoxModelBySlug(slug: BoxModelSlug): BoxModelDefinition {
  return BOX_MODELS.find((m) => m.slug === slug) ?? BOX_MODELS[0]!;
}

const MATERIAL_CUSTOMER_SUBTITLES: Record<string, string> = {
  kraft: 'Papel firme ecológico • Dobrável',
  papelao: 'Papelão branco resistente • Dobrável',
  'mdf-3-cru': 'Madeira 3mm natural • Caixa rígida',
  'mdf-3-branco': 'Madeira 3mm branca • Caixa rígida',
  'mdf-6-cru': 'Madeira 6mm natural • Ultra resistente',
  'mdf-6-branco': 'Madeira 6mm branca • Ultra resistente',
};

/**
 * Retorna descrição amigável do material para o comprador final (sem jargão CAD).
 */
export function getMaterialCustomerSubtitle(material: MaterialSpec): string {
  return (
    MATERIAL_CUSTOMER_SUBTITLES[material.code] ??
    (material.cadType === 'finger_joint'
      ? `Madeira ${material.thicknessMm}mm • Caixa rígida`
      : 'Papel estruturado • Dobrável')
  );
}

export interface BoxUseCasePreset {
  id: string;
  label: string;
  useCase: string;
  modelSlug: BoxModelSlug;
  materialCode: string;
  widthCm: number;
  depthCm: number;
  heightCm: number;
}

/**
 * Presets prontos por uso comum para acelerar a escolha de medidas no Estúdio e na Vitrine.
 */
export const BOX_USE_CASE_PRESETS: readonly BoxUseCasePreset[] = [
  {
    id: 'vela',
    label: 'Vela Aromática',
    useCase: 'Cubo compacto para potes e velas',
    modelSlug: 'presente-cubo',
    materialCode: 'kraft',
    widthCm: 9,
    depthCm: 9,
    heightCm: 10,
  },
  {
    id: 'caneca',
    label: 'Peça & E-commerce',
    useCase: 'Caixa alongada branca para envio seguro',
    modelSlug: 'tampa-articulada',
    materialCode: 'papelao',
    widthCm: 28,
    depthCm: 10,
    heightCm: 4,
  },
  {
    id: 'cafe',
    label: 'Café & Doces',
    useCase: 'Abertura frontal ideal para kits gourmet',
    modelSlug: 'tampa-articulada',
    materialCode: 'kraft',
    widthCm: 12,
    depthCm: 9,
    heightCm: 6,
  },
  {
    id: 'joias-mdf',
    label: 'Joias & Relógios',
    useCase: 'Estojo rígido em MDF branco',
    modelSlug: 'rigida-mdf',
    materialCode: 'mdf-3-branco',
    widthCm: 10,
    depthCm: 10,
    heightCm: 5,
  },
  {
    id: 'kit-corporativo',
    label: 'Kit Corporativo',
    useCase: 'Brindes e garrafas em MDF 6mm',
    modelSlug: 'rigida-mdf',
    materialCode: 'mdf-6-cru',
    widthCm: 22,
    depthCm: 18,
    heightCm: 8,
  },
];
