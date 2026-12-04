import * as THREE from 'three';
import type { FaceKey, MaterialSpec } from '@/lib/cad/types';
import type { StudioState } from '../types';
import { drawLogoLayer, drawTextLayer } from './face-layer-renderer';

export interface FaceTextureParams {
  faceKey: FaceKey | 'bottom';
  faceWidthMm: number;
  faceHeightMm: number;
  material: MaterialSpec;
  studio: StudioState;
  maxAnisotropy?: number;
}

export interface FaceCanvasBundle {
  faceKey: FaceKey | 'bottom';
  cw: number;
  ch: number;
  pxPerMm: number;
  baseCanvas: HTMLCanvasElement;
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
}

function makeSeededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Cria o bundle reutilizável da face (fundo estático cacheado + canvas dinâmico + CanvasTexture),
 * evitando recriar texturas e fibras procedurais durante o arraste de camadas.
 */
export function createFaceCanvasBundle(
  params: Omit<FaceTextureParams, 'studio'>,
): FaceCanvasBundle {
  const { faceKey, faceWidthMm, faceHeightMm, material, maxAnisotropy = 8 } = params;
  const pxPerMm = Math.min(12, 1536 / Math.max(faceWidthMm, faceHeightMm, 1));
  const cw = Math.max(96, Math.round(faceWidthMm * pxPerMm));
  const ch = Math.max(96, Math.round(faceHeightMm * pxPerMm));

  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = cw;
  baseCanvas.height = ch;
  const baseCtx = baseCanvas.getContext('2d');

  if (baseCtx) {
    baseCtx.fillStyle = material.swatchHex;
    baseCtx.fillRect(0, 0, cw, ch);

    const rand = makeSeededRandom(cw * 31 + ch * 17);
    for (let i = 0; i < 650; i++) {
      baseCtx.fillStyle = i % 2 === 0 ? 'rgba(70,40,15,0.032)' : 'rgba(255,255,255,0.035)';
      baseCtx.fillRect(rand() * cw, rand() * ch, rand() * 24 + 3, 1.3);
    }

    baseCtx.strokeStyle =
      material.cadType === 'finger_joint' ? 'rgba(70,38,12,0.52)' : 'rgba(100,60,20,0.22)';
    baseCtx.lineWidth = material.cadType === 'finger_joint' ? Math.max(3, pxPerMm * 1.1) : 3;
    baseCtx.strokeRect(0, 0, cw, ch);

    if (material.code === 'papelao') {
      baseCtx.save();
      baseCtx.setLineDash([Math.max(4, pxPerMm * 3), Math.max(3, pxPerMm * 2.2)]);
      baseCtx.strokeStyle = 'rgba(58, 34, 15, 0.72)';
      baseCtx.lineWidth = Math.max(2.5, pxPerMm * 0.55);
      baseCtx.strokeRect(1.5, 1.5, cw - 3, ch - 3);
      baseCtx.restore();
    }

    if (material.cadType === 'finger_joint') {
      const toothDepthPx = material.thicknessMm * pxPerMm;
      const teethCount = Math.max(3, Math.floor(faceWidthMm / 24) * 2 + 1);
      const stepX = cw / teethCount;
      baseCtx.fillStyle = 'rgba(70,38,12,0.22)';
      for (let i = 1; i < teethCount; i += 2) {
        baseCtx.fillRect(i * stepX, ch - toothDepthPx, stepX, toothDepthPx);
        if (faceKey === 'bottom') {
          baseCtx.fillRect(i * stepX, 0, stepX, toothDepthPx);
        }
      }
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.drawImage(baseCanvas, 0, 0);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;

  return {
    faceKey,
    cw,
    ch,
    pxPerMm,
    baseCanvas,
    canvas,
    texture,
  };
}

/**
 * Repinta apenas a Safe Zone e as camadas ativas sobre o fundo cacheado da face,
 * marcando `texture.needsUpdate = true` sem realocar textura na GPU.
 */
export function paintFaceLayers(
  bundle: FaceCanvasBundle,
  material: MaterialSpec,
  studio: StudioState,
): void {
  const ctx = bundle.canvas.getContext('2d');
  if (!ctx) return;

  const { faceKey, cw, ch, pxPerMm, baseCanvas, texture } = bundle;
  ctx.clearRect(0, 0, cw, ch);
  ctx.drawImage(baseCanvas, 0, 0);

  const faceLayers =
    faceKey === 'bottom' ? [] : studio.layers.filter((layer) => layer.face === faceKey);
  const selectedLayer = studio.layers.find((l) => l.id === studio.selectedLayerId);
  const shouldDrawSafeZone =
    studio.showSafeZone &&
    faceKey !== 'bottom' &&
    (faceLayers.length > 0 || selectedLayer?.face === faceKey);

  if (shouldDrawSafeZone) {
    const marginPx = material.safeMarginMm * pxPerMm;
    if (cw > marginPx * 2 + 10 && ch > marginPx * 2 + 10) {
      ctx.save();
      ctx.setLineDash([8, 5]);
      ctx.strokeStyle = 'rgba(21,128,61,0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(marginPx, marginPx, cw - marginPx * 2, ch - marginPx * 2);
      ctx.restore();
    }
  }

  for (const layer of faceLayers) {
    if (layer.kind === 'logo') {
      drawLogoLayer(ctx, layer, cw, ch, pxPerMm, material.burnHex);
    } else {
      drawTextLayer(ctx, layer, cw, ch, pxPerMm, material.safeMarginMm, material.burnHex);
    }
  }

  texture.needsUpdate = true;
}

/**
 * Gera `THREE.CanvasTexture` na proporção física real (`px/mm`),
 * renderizando todas as camadas atribuídas àquela face.
 */
export function createFaceCanvasTexture(params: FaceTextureParams): THREE.CanvasTexture {
  const bundle = createFaceCanvasBundle(params);
  paintFaceLayers(bundle, params.material, params.studio);
  return bundle.texture;
}
