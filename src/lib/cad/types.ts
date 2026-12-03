import { z } from 'zod';

/** Ponto 2D em milímetros (`[x, y]`), plano Y-up. */
export type Point2D = readonly [number, number];

/** Segmento aberto em milímetros (`[x1, y1, x2, y2]`). */
export type Segment2D = readonly [number, number, number, number];

/** Polilinha 2D em milímetros. Contornos de corte e gravação usam `closed: true`. */
export interface Polyline2D {
  points: Point2D[];
  closed: boolean;
}

export type CadLayerName = 'GRAVACAO' | 'VINCO' | 'CORTE';
export type FaceKey = 'top' | 'front' | 'back' | 'left' | 'right';
export type BoxModelSlug = 'tampa-articulada' | 'presente-cubo' | 'rigida-mdf';
export type LidStyle = 'flat' | 'inset';
export type CreaseMode = 'continuous' | 'dashed';
export type CadType = 'fold' | 'finger_joint';

/**
 * Especificação física e de custo de um material (vinda de `app.ts` ou banco na Fase 3).
 */
export interface MaterialSpec {
  code: string;
  name: string;
  cadType: CadType;
  thicknessMm: number;
  kerfMm: number;
  creaseMode: CreaseMode;
  creaseDashMm: number;
  creaseGapMm: number;
  minQty: number;
  costPerM2: number;
  weightKgM2: number;
  laserSpeedMmS: number;
  minUnitPrice: number;
  safeMarginMm: number;
  swatchHex: string;
  burnHex: string;
  active: boolean;
}

/**
 * Limites físicos da folha / mesa da máquina laser em milímetros.
 */
export interface SheetConfig {
  paperSheetWidthMm: number;
  paperSheetHeightMm: number;
  paperMarginMm: number;
  mdfMaxWidthMm: number;
  mdfMaxHeightMm: number;
  minTextHeightMm: number;
}

export interface BoundingBox2D {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

/**
 * Região de uma face gravável no molde planificado (antes da normalização de folha).
 */
export interface FaceRegion {
  face: FaceKey;
  cx: number;
  cy: number;
  fw: number;
  fh: number;
  rotFaceRad: number;
  safeMarginMm: number;
}

export interface TextEngravingInput {
  text: string;
  fontId: string;
  face: FaceKey;
  sizePercent: number;
  posXPercent: number;
  posYPercent: number;
  rotationDeg: number;
}

export interface LogoEngravingInput {
  /** Contornos fechados normalizados em [-0.5 .. 0.5] (Y-down ou Y-up conforme flag). */
  paths: Point2D[][];
  aspect: number;
  face: FaceKey;
  sizePercent: number;
  posXPercent: number;
  posYPercent: number;
  rotationDeg: number;
  isYDown?: boolean;
}

export type CadIssueCode =
  | 'TEXT_BELOW_MIN_HEIGHT'
  | 'OUTSIDE_SAFE_ZONE'
  | 'EXCEEDS_SHEET_BOUNDS'
  | 'INCOMPATIBLE_MATERIAL_MODEL'
  | 'INVALID_INSET_LID_DIMENSIONS';

export interface CadValidationIssue {
  code: CadIssueCode;
  severity: 'warning' | 'error';
  message: string;
  meta?: Record<string, string | number | boolean>;
}

export interface CadLayerLengths {
  cutMm: number;
  creaseMm: number;
  engraveMm: number;
}

export interface CadDesignResult {
  modelSlug: BoxModelSlug;
  material: MaterialSpec;
  dimensionsMm: {
    width: number;
    depth: number;
    height: number;
  };
  lidStyle: LidStyle;
  layers: {
    cut: Polyline2D[];
    crease: Segment2D[];
    engrave: Polyline2D[];
  };
  faces: Record<FaceKey, FaceRegion>;
  boundingBox: BoundingBox2D;
  usableSheetMm: {
    width: number;
    height: number;
  };
  fitsSheet: boolean;
  wasRotated90: boolean;
  lengthsMm: CadLayerLengths;
  issues: CadValidationIssue[];
  svgPreview: string;
}

export const faceKeySchema = z.enum(['top', 'front', 'back', 'left', 'right']);
export const boxModelSlugSchema = z.enum(['tampa-articulada', 'presente-cubo', 'rigida-mdf']);
export const lidStyleSchema = z.enum(['flat', 'inset']);

export const textEngravingSchema = z.object({
  text: z.string().max(400),
  fontId: z.string().min(1),
  face: faceKeySchema,
  sizePercent: z.number().min(10).max(200),
  posXPercent: z.number().min(2).max(98),
  posYPercent: z.number().min(2).max(98),
  rotationDeg: z.number().min(-180).max(180),
});

export const logoEngravingSchema = z.object({
  paths: z.array(z.array(z.tuple([z.number(), z.number()]).readonly()).min(3)),
  aspect: z.number().positive().max(20),
  face: faceKeySchema,
  sizePercent: z.number().min(10).max(95),
  posXPercent: z.number().min(2).max(98),
  posYPercent: z.number().min(2).max(98),
  rotationDeg: z.number().min(-180).max(180),
  isYDown: z.boolean().optional(),
});

export const materialCalibrationOverrideSchema = z
  .object({
    kerfMm: z.number().min(0).max(1).optional(),
    thicknessMm: z.number().min(0.1).max(20).optional(),
    creaseMode: z.enum(['continuous', 'dashed']).optional(),
    creaseDashMm: z.number().min(0.5).max(30).optional(),
    creaseGapMm: z.number().min(0.5).max(30).optional(),
  })
  .optional();

export const cadRequestSchema = z.object({
  modelSlug: boxModelSlugSchema,
  materialCode: z.string().min(1),
  widthMm: z.number().min(30).max(900),
  depthMm: z.number().min(30).max(900),
  heightMm: z.number().min(20).max(600),
  lidStyle: lidStyleSchema.default('flat'),
  qty: z.number().int().min(1).max(10000).default(25),
  calibration: materialCalibrationOverrideSchema,
  textEngraving: textEngravingSchema.optional(),
  logoEngraving: logoEngravingSchema.optional(),
  textEngravings: z.array(textEngravingSchema).max(12).optional(),
  logoEngravings: z.array(logoEngravingSchema).max(12).optional(),
});

export type CadRequestInput = z.infer<typeof cadRequestSchema>;
