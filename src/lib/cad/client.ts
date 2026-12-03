import {
  DEFAULT_PRICING_SETTINGS,
  DEFAULT_SHEET_SETTINGS,
  getMaterialByCode,
  type PricingSettings,
} from '@/config/app';
import { calculateQuote, type QuoteResult } from '../pricing';
import {
  computeTotalPolylinesLength,
  computeTotalSegmentsLength,
  deduplicateOpenSegments,
} from './geometry';
import { buildKraftCubeModel } from './models/kraft-cube';
import { buildKraftHingedModel } from './models/kraft-hinged';
import { buildMdfFingerJointModel } from './models/mdf-finger-joint';
import { fitAndNormalizeToSheet } from './sheet-validator';
import { projectLogoToPolylines } from './svg-to-polyline';
import type {
  BoundingBox2D,
  BoxModelSlug,
  CadLayerLengths,
  CadValidationIssue,
  FaceKey,
  FaceRegion,
  LidStyle,
  LogoEngravingInput,
  MaterialSpec,
  SheetConfig,
  TextEngravingInput,
} from './types';

export {
  buildKraftCubeModel,
  buildKraftHingedModel,
  buildMdfFingerJointModel,
  calculateQuote,
  computeTotalPolylinesLength,
  computeTotalSegmentsLength,
  deduplicateOpenSegments,
  fitAndNormalizeToSheet,
  projectLogoToPolylines,
};

export interface StudioEvaluationInput {
  modelSlug: BoxModelSlug;
  materialCode: string;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  lidStyle?: LidStyle;
  qty: number;
  textEngraving?: TextEngravingInput;
  logoEngraving?: LogoEngravingInput;
  textEngravings?: TextEngravingInput[];
  logoEngravings?: LogoEngravingInput[];
  sheetConfig?: SheetConfig;
  materialOverride?: MaterialSpec;
  pricingSettings?: PricingSettings;
}

export interface StudioEvaluationResult {
  material: MaterialSpec;
  faces: Record<FaceKey, FaceRegion>;
  boundingBox: BoundingBox2D;
  usableSheetMm: { width: number; height: number };
  fitsSheet: boolean;
  wasRotated90: boolean;
  lengthsMm: CadLayerLengths;
  issues: CadValidationIssue[];
  quote: QuoteResult;
}

/**
 * Avalia medidas, aproveitamento de folha/mesa, rotação 90°, Safe Zone, preço e peso
 * no navegador (sem `node:fs`), mantendo paridade matemática com o servidor.
 */
export function evaluateStudioDesign(input: StudioEvaluationInput): StudioEvaluationResult {
  const sheet = input.sheetConfig ?? DEFAULT_SHEET_SETTINGS;
  const material = input.materialOverride ?? getMaterialByCode(input.materialCode);
  if (!material) {
    throw new Error(`Material não encontrado: ${input.materialCode}`);
  }

  const issues: CadValidationIssue[] = [];
  if (
    (input.modelSlug === 'rigida-mdf' && material.cadType !== 'finger_joint') ||
    (input.modelSlug !== 'rigida-mdf' && material.cadType !== 'fold')
  ) {
    issues.push({
      code: 'INCOMPATIBLE_MATERIAL_MODEL',
      severity: 'error',
      message: `O modelo "${input.modelSlug}" não é compatível com o material "${material.name}".`,
    });
  }

  const modelOut =
    input.modelSlug === 'tampa-articulada'
      ? buildKraftHingedModel(input.widthMm, input.depthMm, input.heightMm, material)
      : input.modelSlug === 'presente-cubo'
        ? buildKraftCubeModel(input.widthMm, input.depthMm, input.heightMm, material)
        : buildMdfFingerJointModel(
            input.widthMm,
            input.depthMm,
            input.heightMm,
            material,
            input.lidStyle ?? 'flat',
          );

  if ('issues' in modelOut && Array.isArray(modelOut.issues)) {
    issues.push(...modelOut.issues);
  }

  const engrave = [];
  const allLogos = [
    ...(input.logoEngravings ?? []),
    ...(input.logoEngraving ? [input.logoEngraving] : []),
  ];
  for (const logoItem of allLogos) {
    if (logoItem.paths.length > 0) {
      const logoFace = modelOut.faces[logoItem.face];
      const logoOut = projectLogoToPolylines(logoItem, logoFace);
      engrave.push(...logoOut.polylines);
      issues.push(...logoOut.issues);
    }
  }

  let estimatedTextEngraveMm = 0;
  const allTexts = [
    ...(input.textEngravings ?? []),
    ...(input.textEngraving ? [input.textEngraving] : []),
  ];
  for (const textItem of allTexts) {
    if (textItem.text.trim().length > 0) {
      const faceRegion = modelOut.faces[textItem.face];
      const lines = textItem.text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      const sizeScale = textItem.sizePercent / 100;
      const estHeightMm = Math.min(faceRegion.fw, faceRegion.fh) * 0.16 * sizeScale * 0.72;

      if (estHeightMm > 0 && estHeightMm < sheet.minTextHeightMm) {
        issues.push({
          code: 'TEXT_BELOW_MIN_HEIGHT',
          severity: 'warning',
          message: `Altura estimada do texto (${estHeightMm.toFixed(1)} mm) abaixo do mínimo legível no laser (${sheet.minTextHeightMm.toFixed(1)} mm).`,
          meta: {
            measuredHeightMm: Number(estHeightMm.toFixed(2)),
            minTextHeightMm: sheet.minTextHeightMm,
          },
        });
      }

      const totalChars = lines.reduce((acc, l) => acc + l.trim().length, 0);
      estimatedTextEngraveMm += totalChars * estHeightMm * 2.8;

      const maxSafeW = faceRegion.fw - 2 * faceRegion.safeMarginMm;
      const maxSafeH = faceRegion.fh - 2 * faceRegion.safeMarginMm;
      const cxOffset = Math.abs(textItem.posXPercent / 100 - 0.5) * faceRegion.fw;
      const cyOffset = Math.abs(0.5 - textItem.posYPercent / 100) * faceRegion.fh;
      const estBlockH = lines.length * estHeightMm * 1.25;

      if (cxOffset > maxSafeW / 2 || cyOffset + estBlockH / 2 > maxSafeH / 2) {
        issues.push({
          code: 'OUTSIDE_SAFE_ZONE',
          severity: 'warning',
          message: `Texto na face "${faceRegion.face}" pode invadir a margem de segurança (${faceRegion.safeMarginMm} mm).`,
          meta: { face: faceRegion.face, safeMarginMm: faceRegion.safeMarginMm },
        });
      }
    }
  }

  const dedupedCrease = deduplicateOpenSegments(modelOut.crease);
  const fitted = fitAndNormalizeToSheet({
    cut: modelOut.cut,
    crease: dedupedCrease,
    engrave,
    cadType: material.cadType,
    sheet,
  });

  issues.push(...fitted.issues);

  const lengthsMm: CadLayerLengths = {
    cutMm: Number(computeTotalPolylinesLength(fitted.cut).toFixed(2)),
    creaseMm: Number(computeTotalSegmentsLength(fitted.crease).toFixed(2)),
    engraveMm: Number(
      (computeTotalPolylinesLength(fitted.engrave) + estimatedTextEngraveMm).toFixed(2),
    ),
  };

  const quote = calculateQuote({
    material,
    boundingBoxMm: fitted.boundingBox,
    lengthsMm,
    qty: input.qty,
    settings: input.pricingSettings ?? DEFAULT_PRICING_SETTINGS,
  });

  return {
    material,
    faces: modelOut.faces,
    boundingBox: fitted.boundingBox,
    usableSheetMm: fitted.usableSheetMm,
    fitsSheet: fitted.fitsSheet && !issues.some((i) => i.severity === 'error'),
    wasRotated90: fitted.wasRotated90,
    lengthsMm,
    issues,
    quote,
  };
}
