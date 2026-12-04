import type { BoxModelSlug, FaceKey, LidStyle, Point2D } from '@/lib/cad/types';
import type { VectorizeMode } from './lib/raster-vectorizer';

export type CameraFocusKey = 'iso' | FaceKey;
export type LogoRenderStyle = 'line' | 'fill';
export type StudioViewerTab = '3d' | 'ai';

export interface StudioTextLayer {
  kind: 'text';
  id: string;
  face: FaceKey;
  text: string;
  fontId: string;
  style: LogoRenderStyle;
  sizePercent: number;
  posXPercent: number;
  posYPercent: number;
  rotationDeg: number;
}

export interface StudioLogoLayer {
  kind: 'logo';
  id: string;
  face: FaceKey;
  fileName: string;
  displayName?: string;
  previewDataUrl?: string;
  recommendedMode?: VectorizeMode;
  recommendationReason?: string;
  hasDarkBackground?: boolean;
  suggestAiClean?: boolean;
  sourceType: 'svg' | 'raster';
  paths: Point2D[][];
  aspect: number;
  segCount: number;
  isHighComplexity: boolean;
  style: LogoRenderStyle;
  mode: VectorizeMode;
  sizePercent: number;
  posXPercent: number;
  posYPercent: number;
  rotationDeg: number;
  threshold: number;
  smoothEps: number;
  invert: boolean;
  /** Indica se a imagem atual foi gerada por limpeza IA com original preservado em memória para reversão. */
  hasAiCleanedOriginal?: boolean;
}

export type StudioLayer = StudioTextLayer | StudioLogoLayer;

export interface StudioState {
  modelSlug: BoxModelSlug;
  materialCode: string;
  widthCm: number;
  depthCm: number;
  heightCm: number;
  lidStyle: LidStyle;
  qty: number;
  layers: StudioLayer[];
  selectedLayerId: string | null;
  showSafeZone: boolean;
  clampToSafeZone: boolean;
  activeCamera: CameraFocusKey;
  activeViewerTab: StudioViewerTab;
}
