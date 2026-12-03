import { z } from 'zod';

const optionalPositiveNumber = z.preprocess((val) => {
  if (val === undefined || val === null || val === '') return undefined;
  const num = Number(val);
  return Number.isFinite(num) ? num : undefined;
}, z.number().positive().optional());

const studioQuerySchema = z.object({
  w: optionalPositiveNumber,
  d: optionalPositiveNumber,
  h: optionalPositiveNumber,
  mat: z.string().trim().min(1).max(40).optional(),
  edit: z.string().trim().min(1).max(80).optional(),
});

export interface StudioInitialPreset {
  widthCm?: number;
  depthCm?: number;
  heightCm?: number;
  materialCode?: string;
}

export interface ParsedStudioQuery {
  initialPreset: StudioInitialPreset;
  editCartItemId: string | null;
}

function clampDim(value: number | undefined, min: number, max: number): number | undefined {
  if (value === undefined) return undefined;
  const clamped = Math.min(max, Math.max(min, value));
  return Number((Math.round(clamped * 2) / 2).toFixed(1));
}

/**
 * Valida e normaliza query params do Estúdio (`?w=&d=&h=&mat=&edit=`) com Zod e clamp seguro.
 */
export function parseStudioQueryParams(
  raw: Record<string, string | string[] | undefined>,
): ParsedStudioQuery {
  const pickFirst = (value: string | string[] | undefined) =>
    Array.isArray(value) ? value[0] : value;

  const parsed = studioQuerySchema.safeParse({
    w: pickFirst(raw.w),
    d: pickFirst(raw.d),
    h: pickFirst(raw.h),
    mat: pickFirst(raw.mat),
    edit: pickFirst(raw.edit),
  });

  if (!parsed.success) {
    return { initialPreset: {}, editCartItemId: null };
  }

  return {
    initialPreset: {
      widthCm: clampDim(parsed.data.w, 4, 60),
      depthCm: clampDim(parsed.data.d, 4, 60),
      heightCm: clampDim(parsed.data.h, 3, 40),
      materialCode: parsed.data.mat,
    },
    editCartItemId: parsed.data.edit ?? null,
  };
}
