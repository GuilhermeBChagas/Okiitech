import { z } from 'zod';
import {
  DEFAULT_MATERIALS,
  DEFAULT_PRICING_SETTINGS,
  DEFAULT_SHEET_SETTINGS,
  getMaterialByCode,
  type PricingSettings,
} from '@/config/app';
import type { MaterialSpec, SheetConfig } from '@/lib/cad/types';
import type { Database } from '@/types/database.types';
import { isSupabaseConfigured } from './env';
import { createSupabaseServerClient, createSupabaseServiceRoleClient } from './server';

type MaterialRow = Database['public']['Tables']['materials']['Row'];

const MATERIAL_COLUMNS =
  'code, name, cad_type, thickness_mm, kerf_mm, crease_mode, crease_dash_mm, crease_gap_mm, cost_per_m2, weight_kg_m2, laser_speed_mm_s, min_qty, min_unit_price, safe_margin_mm, swatch_hex, burn_hex, active, updated_at' as const;

const publicShopConfigSchema = z.object({
  paper_sheet_w_mm: z.coerce.number().optional(),
  paper_sheet_h_mm: z.coerce.number().optional(),
  paper_margin_mm: z.coerce.number().optional(),
  mdf_max_w_mm: z.coerce.number().optional(),
  mdf_max_h_mm: z.coerce.number().optional(),
  min_text_height_mm: z.coerce.number().optional(),
  laser_cost_per_min: z.coerce.number().optional(),
  default_margin_multiplier: z.coerce.number().optional(),
  packaging_weight_kg: z.coerce.number().optional(),
  pix_discount_percent: z.coerce.number().optional(),
});

/**
 * Converte registro da tabela `materials` para o contrato `MaterialSpec` do motor CAD.
 */
export function mapMaterialRowToSpec(row: MaterialRow): MaterialSpec {
  return {
    code: row.code,
    name: row.name,
    cadType: row.cad_type === 'finger_joint' ? 'finger_joint' : 'fold',
    thicknessMm: Number(row.thickness_mm),
    kerfMm: Number(row.kerf_mm),
    creaseMode: row.crease_mode === 'dashed' ? 'dashed' : 'continuous',
    creaseDashMm: Number(row.crease_dash_mm),
    creaseGapMm: Number(row.crease_gap_mm),
    minQty: Number(row.min_qty),
    costPerM2: Number(row.cost_per_m2),
    weightKgM2: Number(row.weight_kg_m2),
    laserSpeedMmS: Number(row.laser_speed_mm_s),
    minUnitPrice: Number(row.min_unit_price),
    safeMarginMm: Number(row.safe_margin_mm),
    swatchHex: row.swatch_hex,
    burnHex: row.burn_hex,
    active: row.active,
  };
}

/**
 * Carrega materiais ativos calibrados no banco com fallback seguro para constantes locais.
 */
export async function getActiveMaterialsServer(): Promise<MaterialSpec[]> {
  if (!isSupabaseConfigured()) {
    return [...DEFAULT_MATERIALS];
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from('materials')
      .select(MATERIAL_COLUMNS)
      .eq('active', true)
      .order('code', { ascending: true });

    if (error || !data || data.length === 0) {
      return [...DEFAULT_MATERIALS];
    }
    return data.map(mapMaterialRowToSpec);
  } catch {
    return [...DEFAULT_MATERIALS];
  }
}

/**
 * Carrega um material específico calibrado no banco (inclusive inativo para pedidos antigos).
 */
export async function getMaterialByCodeServer(code: string): Promise<MaterialSpec | undefined> {
  if (!isSupabaseConfigured()) {
    return getMaterialByCode(code);
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from('materials')
      .select(MATERIAL_COLUMNS)
      .eq('code', code)
      .maybeSingle();

    if (error || !data) {
      return getMaterialByCode(code);
    }
    return mapMaterialRowToSpec(data);
  } catch {
    return getMaterialByCode(code);
  }
}

/**
 * Carrega limites de folha/mesa e parâmetros públicos de precificação via RPC segura.
 */
export async function getPublicShopConfigServer(): Promise<{
  sheetConfig: SheetConfig;
  pricingSettings: PricingSettings;
  pixDiscountPercent: number;
}> {
  const fallback = {
    sheetConfig: { ...DEFAULT_SHEET_SETTINGS },
    pricingSettings: { ...DEFAULT_PRICING_SETTINGS },
    pixDiscountPercent: 5,
  };

  if (!isSupabaseConfigured()) {
    return fallback;
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc('get_public_shop_config');
    if (error || !data) {
      return fallback;
    }

    const parsed = publicShopConfigSchema.safeParse(data);
    if (!parsed.success) {
      return fallback;
    }
    const cfg = parsed.data;

    return {
      sheetConfig: {
        paperSheetWidthMm: cfg.paper_sheet_w_mm ?? DEFAULT_SHEET_SETTINGS.paperSheetWidthMm,
        paperSheetHeightMm: cfg.paper_sheet_h_mm ?? DEFAULT_SHEET_SETTINGS.paperSheetHeightMm,
        paperMarginMm: cfg.paper_margin_mm ?? DEFAULT_SHEET_SETTINGS.paperMarginMm,
        mdfMaxWidthMm: cfg.mdf_max_w_mm ?? DEFAULT_SHEET_SETTINGS.mdfMaxWidthMm,
        mdfMaxHeightMm: cfg.mdf_max_h_mm ?? DEFAULT_SHEET_SETTINGS.mdfMaxHeightMm,
        minTextHeightMm: cfg.min_text_height_mm ?? DEFAULT_SHEET_SETTINGS.minTextHeightMm,
      },
      pricingSettings: {
        laserCostPerMinBrl: cfg.laser_cost_per_min ?? DEFAULT_PRICING_SETTINGS.laserCostPerMinBrl,
        defaultMarginMultiplier:
          cfg.default_margin_multiplier ?? DEFAULT_PRICING_SETTINGS.defaultMarginMultiplier,
        packagingWeightKg: cfg.packaging_weight_kg ?? DEFAULT_PRICING_SETTINGS.packagingWeightKg,
      },
      pixDiscountPercent: cfg.pix_discount_percent ?? 5,
    };
  } catch {
    return fallback;
  }
}

/**
 * Busca material no servidor via `service_role` (seguro para webhooks sem cookies).
 */
export async function getMaterialByCodeAdmin(code: string): Promise<MaterialSpec | undefined> {
  if (!isSupabaseConfigured()) {
    return getMaterialByCode(code);
  }
  try {
    const adminClient = createSupabaseServiceRoleClient();
    const { data, error } = await adminClient
      .from('materials')
      .select(MATERIAL_COLUMNS)
      .eq('code', code)
      .maybeSingle();

    if (error || !data) {
      return getMaterialByCode(code);
    }
    return mapMaterialRowToSpec(data);
  } catch {
    return getMaterialByCode(code);
  }
}

/**
 * Busca configuração pública da loja via `service_role` (seguro para webhooks sem cookies).
 */
export async function getShopConfigAdmin() {
  const fallback = {
    sheetConfig: { ...DEFAULT_SHEET_SETTINGS },
    pricingSettings: { ...DEFAULT_PRICING_SETTINGS },
    pixDiscountPercent: 5,
  };
  if (!isSupabaseConfigured()) {
    return fallback;
  }

  try {
    const adminClient = createSupabaseServiceRoleClient();
    const { data, error } = await adminClient.rpc('get_public_shop_config');
    if (error || !data) {
      return fallback;
    }

    const parsed = publicShopConfigSchema.safeParse(data);
    if (!parsed.success) {
      return fallback;
    }
    const cfg = parsed.data;

    return {
      sheetConfig: {
        paperSheetWidthMm: cfg.paper_sheet_w_mm ?? DEFAULT_SHEET_SETTINGS.paperSheetWidthMm,
        paperSheetHeightMm: cfg.paper_sheet_h_mm ?? DEFAULT_SHEET_SETTINGS.paperSheetHeightMm,
        paperMarginMm: cfg.paper_margin_mm ?? DEFAULT_SHEET_SETTINGS.paperMarginMm,
        mdfMaxWidthMm: cfg.mdf_max_w_mm ?? DEFAULT_SHEET_SETTINGS.mdfMaxWidthMm,
        mdfMaxHeightMm: cfg.mdf_max_h_mm ?? DEFAULT_SHEET_SETTINGS.mdfMaxHeightMm,
        minTextHeightMm: cfg.min_text_height_mm ?? DEFAULT_SHEET_SETTINGS.minTextHeightMm,
      },
      pricingSettings: {
        laserCostPerMinBrl: cfg.laser_cost_per_min ?? DEFAULT_PRICING_SETTINGS.laserCostPerMinBrl,
        defaultMarginMultiplier:
          cfg.default_margin_multiplier ?? DEFAULT_PRICING_SETTINGS.defaultMarginMultiplier,
        packagingWeightKg: cfg.packaging_weight_kg ?? DEFAULT_PRICING_SETTINGS.packagingWeightKg,
      },
      pixDiscountPercent: cfg.pix_discount_percent ?? 5,
    };
  } catch {
    return fallback;
  }
}
