import type { BoxModelSlug, FaceKey, LidStyle, Point2D } from '@/lib/cad/types';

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
export const CART_UPDATED_EVENT = 'caixalab:cart-updated';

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
