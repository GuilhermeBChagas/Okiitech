import type {
  BoundingBox2D,
  BoxModelSlug,
  CadLayerLengths,
  CadValidationIssue,
  CreaseMode,
  FaceKey,
  LidStyle,
  Point2D,
} from '@/lib/cad/types';
import type { QuoteResult } from '@/lib/pricing';

export interface CadLabLogoState {
  fileName: string;
  paths: Point2D[][];
  aspect: number;
  segCount: number;
  face: FaceKey;
  sizePercent: number;
  posXPercent: number;
  posYPercent: number;
  rotationDeg: number;
}

export interface CadLabFormState {
  modelSlug: BoxModelSlug;
  materialCode: string;
  widthCm: number;
  depthCm: number;
  heightCm: number;
  lidStyle: LidStyle;
  qty: number;
  kerfMm: number;
  creaseMode: CreaseMode;
  creaseDashMm: number;
  creaseGapMm: number;
  text: string;
  fontId: string;
  face: FaceKey;
  sizePercent: number;
  posXPercent: number;
  posYPercent: number;
  rotationDeg: number;
  logo: CadLabLogoState | null;
}

export interface CadLabPreviewResponse {
  svgPreview: string;
  boundingBox: BoundingBox2D;
  usableSheetMm: { width: number; height: number };
  fitsSheet: boolean;
  wasRotated90: boolean;
  lengthsMm: CadLayerLengths;
  issues: CadValidationIssue[];
  quote: QuoteResult;
  entityCounts: {
    cutPolylines: number;
    creaseSegments: number;
    engravePolylines: number;
  };
}
