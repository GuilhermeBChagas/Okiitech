import { DEFAULT_MATERIALS, type PricingSettings } from '@/config/app';
import { evaluateStudioDesign } from '@/lib/cad/client';
import type { BoxModelSlug, FaceKey, LidStyle, MaterialSpec, Point2D } from '@/lib/cad/types';

export interface StoredCartTextLayer {
  kind: 'text';
  face: FaceKey;
  text: string;
  fontId: string;
  style?: 'line' | 'fill';
  sizePercent: number;
  posXPercent: number;
  posYPercent: number;
  rotationDeg: number;
}

export interface StoredCartLogoLayer {
  kind: 'logo';
  face: FaceKey;
  paths: Point2D[][];
  aspect: number;
  style?: 'line' | 'fill';
  sizePercent: number;
  posXPercent: number;
  posYPercent: number;
  rotationDeg: number;
  isYDown?: boolean;
}

export type StoredCartLayer = StoredCartTextLayer | StoredCartLogoLayer;

export interface StoredCartCustomization {
  version: 2;
  layers: StoredCartLayer[];
}

export interface LocalCartItem {
  id: string;
  modelSlug: BoxModelSlug;
  modelName: string;
  materialCode: string;
  materialName: string;
  widthCm: number;
  depthCm: number;
  heightCm: number;
  lidStyle: LidStyle;
  qty: number;
  unitPriceBrl: number;
  totalBrl: number;
  weightKg: number;
  textSummary: string;
  hasLogo: boolean;
  customization: StoredCartCustomization;
  thumbnailDataUrl: string | null;
}

const STORAGE_KEY = 'caixalab_cart_v1';
const ZIP_STORAGE_KEY = 'caixalab_shipping_zip_v1';
export const CART_UPDATED_EVENT = 'caixalab:cart-updated';
export const CART_OPEN_EVENT = 'caixalab:cart-open';

function normalizeCartItem(raw: Partial<LocalCartItem>): LocalCartItem | null {
  if (!raw?.id || !raw.modelSlug || !raw.materialCode) {
    return null;
  }
  return {
    id: String(raw.id),
    modelSlug: raw.modelSlug,
    modelName: raw.modelName ?? 'Embalagem Sob Medida',
    materialCode: raw.materialCode,
    materialName: raw.materialName ?? raw.materialCode,
    widthCm: Number(raw.widthCm) || 12,
    depthCm: Number(raw.depthCm) || 9,
    heightCm: Number(raw.heightCm) || 6,
    lidStyle: raw.lidStyle === 'inset' ? 'inset' : 'flat',
    qty: Math.max(1, Math.round(Number(raw.qty) || 1)),
    unitPriceBrl: Number(raw.unitPriceBrl) || 0,
    totalBrl: Number(raw.totalBrl) || 0,
    weightKg: Number(raw.weightKg) || 0.2,
    textSummary: typeof raw.textSummary === 'string' ? raw.textSummary : '',
    hasLogo: Boolean(raw.hasLogo),
    customization:
      raw.customization?.version === 2 && Array.isArray(raw.customization.layers)
        ? raw.customization
        : { version: 2, layers: [] },
    thumbnailDataUrl: typeof raw.thumbnailDataUrl === 'string' ? raw.thumbnailDataUrl : null,
  };
}

/**
 * Gera assinatura determinística de um item da sacola para deduplicação inteligente.
 */
export function getCartItemSignature(
  item: Pick<
    LocalCartItem,
    'modelSlug' | 'materialCode' | 'widthCm' | 'depthCm' | 'heightCm' | 'lidStyle' | 'customization'
  >,
): string {
  const normalizedLayers = item.customization.layers.map((layer) => {
    if (layer.kind === 'text') {
      return {
        k: 'text',
        f: layer.face,
        t: layer.text.trim(),
        fn: layer.fontId,
        st: layer.style ?? 'fill',
        s: Number(layer.sizePercent.toFixed(1)),
        x: Number(layer.posXPercent.toFixed(1)),
        y: Number(layer.posYPercent.toFixed(1)),
        r: Number(layer.rotationDeg.toFixed(1)),
      };
    }
    return {
      k: 'logo',
      f: layer.face,
      p: layer.paths.length,
      p0: layer.paths[0]?.slice(0, 3) ?? [],
      a: Number(layer.aspect.toFixed(3)),
      st: layer.style ?? 'line',
      s: Number(layer.sizePercent.toFixed(1)),
      x: Number(layer.posXPercent.toFixed(1)),
      y: Number(layer.posYPercent.toFixed(1)),
      r: Number(layer.rotationDeg.toFixed(1)),
    };
  });

  return JSON.stringify({
    m: item.modelSlug,
    mat: item.materialCode,
    w: Number(item.widthCm.toFixed(1)),
    d: Number(item.depthCm.toFixed(1)),
    h: Number(item.heightCm.toFixed(1)),
    lid: item.lidStyle,
    l: normalizedLayers,
  });
}

/**
 * Recalcula preço unitário (com desconto progressivo), total e peso de um item da sacola
 * usando o mesmo motor CAD/precificação do servidor.
 */
export function recalculateCartItem(
  item: LocalCartItem,
  nextQty: number,
  materials: readonly MaterialSpec[] = DEFAULT_MATERIALS,
  pricingSettings?: PricingSettings,
): LocalCartItem {
  const material =
    materials.find((m) => m.code === item.materialCode) ??
    DEFAULT_MATERIALS.find((m) => m.code === item.materialCode);
  const minQty = material?.minQty ?? (item.materialCode.startsWith('mdf') ? 1 : 10);
  const clampedQty = Math.max(minQty, Math.min(5000, Math.round(nextQty)));

  if (!material) {
    const unitWeight = item.weightKg / Math.max(1, item.qty);
    return {
      ...item,
      qty: clampedQty,
      totalBrl: Number((item.unitPriceBrl * clampedQty).toFixed(2)),
      weightKg: Number((unitWeight * clampedQty).toFixed(3)),
    };
  }

  const textEngravings = item.customization.layers
    .filter((l): l is StoredCartTextLayer => l.kind === 'text' && l.text.trim().length > 0)
    .map((l) => ({
      text: l.text,
      fontId: l.fontId,
      face: l.face,
      sizePercent: l.sizePercent,
      posXPercent: l.posXPercent,
      posYPercent: l.posYPercent,
      rotationDeg: l.rotationDeg,
    }));

  const logoEngravings = item.customization.layers
    .filter((l): l is StoredCartLogoLayer => l.kind === 'logo' && l.paths.length > 0)
    .map((l) => ({
      paths: l.paths,
      aspect: l.aspect,
      face: l.face,
      sizePercent: l.sizePercent,
      posXPercent: l.posXPercent,
      posYPercent: l.posYPercent,
      rotationDeg: l.rotationDeg,
      isYDown: l.isYDown ?? true,
    }));

  const evaluated = evaluateStudioDesign({
    modelSlug: item.modelSlug,
    materialCode: item.materialCode,
    widthMm: item.widthCm * 10,
    depthMm: item.depthCm * 10,
    heightMm: item.heightCm * 10,
    lidStyle: item.lidStyle,
    qty: clampedQty,
    textEngravings,
    logoEngravings,
    materialOverride: material,
    pricingSettings,
  });

  return {
    ...item,
    qty: clampedQty,
    unitPriceBrl: evaluated.quote.unitPriceBrl,
    totalBrl: evaluated.quote.totalBrl,
    weightKg: evaluated.quote.weightKg,
  };
}

/**
 * Calcula valor final no Pix e economia total em reais.
 */
export function calculatePixPrice(
  totalBrl: number,
  pixDiscountPercent = 5,
): { pixTotalBrl: number; savingsBrl: number } {
  const safeTotal = Math.max(0, totalBrl);
  const savingsBrl = Number(((safeTotal * pixDiscountPercent) / 100).toFixed(2));
  const pixTotalBrl = Number(Math.max(0, safeTotal - savingsBrl).toFixed(2));
  return { pixTotalBrl, savingsBrl };
}

/**
 * Lê o último CEP informado na sacola/checkout na sessão atual.
 */
export function readLastZipCode(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.sessionStorage.getItem(ZIP_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

/**
 * Salva o CEP digitado na sessão para evitar redigitação entre Sacola e Checkout.
 */
export function writeLastZipCode(zip: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(ZIP_STORAGE_KEY, zip);
  } catch {
    // Ignora bloqueio de sessionStorage em modo privado
  }
}

/**
 * Lê os itens da sacola local no navegador com migração segura de itens v1.
 */
export function readLocalCart(): LocalCartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => normalizeCartItem(item as Partial<LocalCartItem>))
      .filter((item): item is LocalCartItem => item !== null);
  } catch {
    return [];
  }
}

/**
 * Persiste a sacola no `localStorage` e notifica os ouvintes da loja.
 * Em caso de estouro de quota, descarta miniaturas mantendo os vetores.
 */
export function writeLocalCart(items: LocalCartItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent(CART_UPDATED_EVENT));
  } catch {
    try {
      const compact = items.map((item) => ({ ...item, thumbnailDataUrl: null }));
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
      window.dispatchEvent(new CustomEvent(CART_UPDATED_EVENT));
    } catch {
      // Ignora falha de quota em modo privado
    }
  }
}
