import { DEFAULT_SHEET_SETTINGS, getMaterialByCode } from '@/config/app';
import { writeDxfR12 } from './dxf-r12-writer';
import {
  computeTotalPolylinesLength,
  computeTotalSegmentsLength,
  deduplicateOpenSegments,
} from './geometry';
import { buildKraftCubeModel } from './models/kraft-cube';
import { buildKraftHingedModel } from './models/kraft-hinged';
import { buildMdfFingerJointModel } from './models/mdf-finger-joint';
import { fitAndNormalizeToSheet } from './sheet-validator';
import { renderCadSvgPreview } from './svg-preview';
import { projectLogoToPolylines } from './svg-to-polyline';
import { convertTextToPolylines } from './text-to-polyline';
import {
  type CadDesignResult,
  type CadRequestInput,
  type CadValidationIssue,
  cadRequestSchema,
  type MaterialSpec,
  type SheetConfig,
} from './types';

export interface GenerateCadOptions {
  materialOverride?: MaterialSpec;
  sheetConfig?: SheetConfig;
}

/**
 * Fachada principal do motor CAD:
 * 1. Valida entrada via `zod`.
 * 2. Constrói a geometria paramétrica do modelo + material (com compensação de *kerf* e vinco).
 * 3. Converte texto `.TTF` (`opentype.js`) e logo vetorial na camada `GRAVACAO`.
 * 4. Deduplica vincos, normaliza origem `(0,0)` e valida área útil da folha (`640×940 mm` / rotação `90°`).
 */
export function generateBoxCadDesign(
  rawInput: CadRequestInput,
  options: GenerateCadOptions = {},
): CadDesignResult {
  const input = cadRequestSchema.parse(rawInput);
  const sheet = options.sheetConfig ?? DEFAULT_SHEET_SETTINGS;
  const baseMat = options.materialOverride ?? getMaterialByCode(input.materialCode);
  if (!baseMat) {
    throw new Error(`Material não encontrado: ${input.materialCode}`);
  }

  const material: MaterialSpec = {
    ...baseMat,
    kerfMm: input.calibration?.kerfMm ?? baseMat.kerfMm,
    thicknessMm: input.calibration?.thicknessMm ?? baseMat.thicknessMm,
    creaseMode: input.calibration?.creaseMode ?? baseMat.creaseMode,
    creaseDashMm: input.calibration?.creaseDashMm ?? baseMat.creaseDashMm,
    creaseGapMm: input.calibration?.creaseGapMm ?? baseMat.creaseGapMm,
  };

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
            input.lidStyle,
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

  const allTexts = [
    ...(input.textEngravings ?? []),
    ...(input.textEngraving ? [input.textEngraving] : []),
  ];
  for (const textItem of allTexts) {
    if (textItem.text.trim().length > 0) {
      const textFace = modelOut.faces[textItem.face];
      const textOut = convertTextToPolylines(textItem, textFace, sheet.minTextHeightMm);
      engrave.push(...textOut.polylines);
      issues.push(...textOut.issues);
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

  const lengthsMm = {
    cutMm: Number(computeTotalPolylinesLength(fitted.cut).toFixed(2)),
    creaseMm: Number(computeTotalSegmentsLength(fitted.crease).toFixed(2)),
    engraveMm: Number(computeTotalPolylinesLength(fitted.engrave).toFixed(2)),
  };

  const svgPreview = renderCadSvgPreview({
    cut: fitted.cut,
    crease: fitted.crease,
    engrave: fitted.engrave,
    boundingBox: fitted.boundingBox,
    usableSheetMm: fitted.usableSheetMm,
  });

  return {
    modelSlug: input.modelSlug,
    material,
    dimensionsMm: {
      width: input.widthMm,
      depth: input.depthMm,
      height: input.heightMm,
    },
    lidStyle: input.lidStyle,
    layers: {
      cut: fitted.cut,
      crease: fitted.crease,
      engrave: fitted.engrave,
    },
    faces: modelOut.faces,
    boundingBox: fitted.boundingBox,
    usableSheetMm: fitted.usableSheetMm,
    fitsSheet: fitted.fitsSheet && !issues.some((i) => i.severity === 'error'),
    wasRotated90: fitted.wasRotated90,
    lengthsMm,
    issues,
    svgPreview,
  };
}

/**
 * Formata o nome oficial de exportação do arquivo `.DXF`.
 */
export function buildDxfFileName(
  orderOrPrefix: string | number,
  materialCode: string,
  widthMm: number,
  depthMm: number,
  heightMm: number,
): string {
  const mat = materialCode.toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  return `PEDIDO_${orderOrPrefix}_${mat}_${Math.round(widthMm)}x${Math.round(depthMm)}x${Math.round(heightMm)}mm.dxf`;
}

/**
 * Gera o conteúdo `.DXF` R12 pronto para o SmartCarve. Lança erro se exceder a folha/mesa.
 */
export function exportBoxToDxf(
  rawInput: CadRequestInput,
  orderOrPrefix: string | number = 'LAB',
  options: GenerateCadOptions = {},
): { dxfContent: string; fileName: string; design: CadDesignResult } {
  const design = generateBoxCadDesign(rawInput, options);
  if (!design.fitsSheet) {
    const errorMsg =
      design.issues.find((i) => i.severity === 'error')?.message ??
      'Molde incompatível com a área útil da máquina.';
    throw new Error(errorMsg);
  }

  const dxfContent = writeDxfR12({
    engrave: design.layers.engrave,
    crease: design.layers.crease,
    cut: design.layers.cut,
    boundingBox: design.boundingBox,
  });

  const fileName = buildDxfFileName(
    orderOrPrefix,
    design.material.code,
    design.dimensionsMm.width,
    design.dimensionsMm.depth,
    design.dimensionsMm.height,
  );

  return { dxfContent, fileName, design };
}

export {
  buildSheetGeometry,
  buildSheetUnifiedDxf,
  extractNestableParts,
  type NestablePart,
  type NestedSheet,
  type NestMdfMode,
  type NestPlacement,
  type NestResult,
  type NestSheetConfig,
  type NestSourceItem,
  type NestUnplaced,
  nestParts,
} from './nesting';
