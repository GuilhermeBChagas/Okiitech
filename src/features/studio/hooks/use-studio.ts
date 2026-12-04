'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  DEFAULT_MATERIALS,
  DEFAULT_PRICING_SETTINGS,
  DEFAULT_SHEET_SETTINGS,
  getBoxModelBySlug,
  getMaterialByCode,
  type PricingSettings,
} from '@/config/app';
import { readLocalCart } from '@/features/storefront/lib/local-cart';
import { evaluateStudioDesign } from '@/lib/cad/client';
import { parseSvgToNormalizedPaths } from '@/lib/cad/svg-parser';
import type { BoxModelSlug, FaceKey, MaterialSpec, SheetConfig } from '@/lib/cad/types';
import {
  createRasterThumbnailDataUrl,
  createSvgThumbnailDataUrl,
  formatFriendlyLogoName,
} from '../lib/logo-utils';
import {
  analyzeImageElement,
  type VectorizeMode,
  vectorizeImageElement,
} from '../lib/raster-vectorizer';
import {
  clampPositionToSafeZone,
  getFaceDimensionsMm,
  getSafeZoneBoundsPct,
} from '../lib/safe-zone';
import type { StudioInitialPreset } from '../lib/studio-presets';
import type { StudioLayer, StudioLogoLayer, StudioState, StudioTextLayer } from '../types';

const MAX_LAYERS = 12;

function nextLayerId(prefix: 'txt' | 'logo'): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function suggestPositionOnFace(existingLayers: readonly StudioLayer[], face: FaceKey): number {
  const onFace = existingLayers.filter((l) => l.face === face);
  if (onFace.length === 0) return 50;
  const hasTopHalf = onFace.some((l) => l.posYPercent < 45);
  const hasBottomHalf = onFace.some((l) => l.posYPercent > 55);
  if (!hasBottomHalf) return 72;
  if (!hasTopHalf) return 28;
  return Math.min(78, 30 + ((onFace.length * 14) % 48));
}

export interface UseStudioOptions {
  materials?: readonly MaterialSpec[];
  sheetConfig?: SheetConfig;
  pricingSettings?: PricingSettings;
  initialPreset?: StudioInitialPreset;
  editCartItemId?: string | null;
}

/**
 * Hook principal do Estúdio 3D com suporte a múltiplas personalizações simultâneas
 * na mesma face ou em faces diferentes, presets e edição de itens da sacola.
 */
export function useStudio(initialModelSlug: BoxModelSlug, options: UseStudioOptions = {}) {
  const availableMaterials =
    options.materials && options.materials.length > 0 ? options.materials : DEFAULT_MATERIALS;
  const sheetConfig = options.sheetConfig ?? DEFAULT_SHEET_SETTINGS;
  const pricingSettings = options.pricingSettings ?? DEFAULT_PRICING_SETTINGS;

  const initialModel = getBoxModelBySlug(initialModelSlug);
  const compatibleInitialMaterials = availableMaterials.filter((m) =>
    initialModel.supportedCadTypes.includes(m.cadType),
  );
  const presetMaterial = options.initialPreset?.materialCode
    ? compatibleInitialMaterials.find((m) => m.code === options.initialPreset?.materialCode)
    : undefined;
  const initialMat =
    presetMaterial ??
    compatibleInitialMaterials.find((m) => m.code === initialModel.defaultMaterialCode) ??
    compatibleInitialMaterials[0] ??
    getMaterialByCode(initialModel.defaultMaterialCode) ??
    availableMaterials[0]!;

  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [state, setState] = useState<StudioState>(() => ({
    modelSlug: initialModel.slug,
    materialCode: initialMat.code,
    widthCm: options.initialPreset?.widthCm ?? initialModel.defaultDimensionsCm.width,
    depthCm: options.initialPreset?.depthCm ?? initialModel.defaultDimensionsCm.depth,
    heightCm: options.initialPreset?.heightCm ?? initialModel.defaultDimensionsCm.height,
    lidStyle: 'flat',
    qty: Math.max(25, initialMat.minQty),
    layers: [],
    selectedLayerId: null,
    showSafeZone: true,
    clampToSafeZone: true,
    activeCamera: 'iso',
    activeViewerTab: '3d',
  }));

  useEffect(() => {
    const editId = options.editCartItemId;
    if (!editId) return;
    const item = readLocalCart().find((entry) => entry.id === editId);
    if (!item) return;

    const restoredLayers: StudioLayer[] = item.customization.layers.map((layer, idx) => {
      if (layer.kind === 'text') {
        return {
          kind: 'text',
          id: `txt-edit-${idx}-${Date.now()}`,
          face: layer.face,
          text: layer.text,
          fontId: layer.fontId,
          style: layer.style ?? 'fill',
          sizePercent: layer.sizePercent,
          posXPercent: layer.posXPercent,
          posYPercent: layer.posYPercent,
          rotationDeg: layer.rotationDeg,
        };
      }
      const segCount = layer.paths.reduce((acc, poly) => acc + poly.length, 0);
      return {
        kind: 'logo',
        id: `logo-edit-${idx}-${Date.now()}`,
        face: layer.face,
        fileName: 'Logo personalizada',
        sourceType: 'svg',
        paths: layer.paths,
        aspect: layer.aspect,
        segCount,
        isHighComplexity: segCount > 900,
        style: layer.style ?? 'line',
        mode: 'smart',
        sizePercent: layer.sizePercent,
        posXPercent: layer.posXPercent,
        posYPercent: layer.posYPercent,
        rotationDeg: layer.rotationDeg,
        threshold: 160,
        smoothEps: 1.2,
        invert: false,
      };
    });

    setEditingItemId(item.id);
    setState((prev) => ({
      ...prev,
      modelSlug: item.modelSlug,
      materialCode: item.materialCode,
      widthCm: item.widthCm,
      depthCm: item.depthCm,
      heightCm: item.heightCm,
      lidStyle: item.lidStyle,
      qty: item.qty,
      layers: restoredLayers,
      selectedLayerId: restoredLayers[0]?.id ?? null,
    }));
  }, [options.editCartItemId]);

  const rasterImagesRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const originalRasterImagesRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const retraceTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  useEffect(() => {
    const timers = retraceTimersRef.current;
    return () => {
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  const compatibleMaterials = useMemo(() => {
    const model = getBoxModelBySlug(state.modelSlug);
    return availableMaterials.filter((m) => model.supportedCadTypes.includes(m.cadType));
  }, [availableMaterials, state.modelSlug]);

  const activeMaterial = useMemo(
    () =>
      availableMaterials.find((m) => m.code === state.materialCode) ??
      availableMaterials[0] ??
      DEFAULT_MATERIALS[0]!,
    [availableMaterials, state.materialCode],
  );

  const selectedLayer = useMemo(
    () => state.layers.find((l) => l.id === state.selectedLayerId) ?? state.layers[0] ?? null,
    [state.layers, state.selectedLayerId],
  );

  const evaluation = useMemo(() => {
    const textEngravings = state.layers
      .filter((l): l is StudioTextLayer => l.kind === 'text' && l.text.trim().length > 0)
      .map((l) => ({
        text: l.text,
        fontId: l.fontId,
        face: l.face,
        sizePercent: l.sizePercent,
        posXPercent: l.posXPercent,
        posYPercent: l.posYPercent,
        rotationDeg: l.rotationDeg,
      }));

    const logoEngravings = state.layers
      .filter((l): l is StudioLogoLayer => l.kind === 'logo' && l.paths.length > 0)
      .map((l) => ({
        paths: l.paths,
        aspect: l.aspect,
        face: l.face,
        sizePercent: l.sizePercent,
        posXPercent: l.posXPercent,
        posYPercent: l.posYPercent,
        rotationDeg: l.rotationDeg,
        isYDown: true,
      }));

    return evaluateStudioDesign({
      modelSlug: state.modelSlug,
      materialCode: state.materialCode,
      widthMm: state.widthCm * 10,
      depthMm: state.depthCm * 10,
      heightMm: state.heightCm * 10,
      lidStyle: state.lidStyle,
      qty: state.qty,
      textEngravings,
      logoEngravings,
      materialOverride: activeMaterial,
      sheetConfig,
      pricingSettings,
    });
  }, [state, activeMaterial, sheetConfig, pricingSettings]);

  const setMaterial = (code: string) => {
    const mat = availableMaterials.find((m) => m.code === code) ?? getMaterialByCode(code);
    if (!mat) return;

    setState((prev) => {
      const currentModel = getBoxModelBySlug(prev.modelSlug);
      const nextModelSlug = currentModel.supportedCadTypes.includes(mat.cadType)
        ? prev.modelSlug
        : mat.cadType === 'finger_joint'
          ? 'rigida-mdf'
          : 'tampa-articulada';
      const nextQty = Math.max(prev.qty, mat.minQty);
      const nextLayers = prev.clampToSafeZone
        ? prev.layers.map((layer) => {
            const dims = getFaceDimensionsMm(
              layer.face,
              prev.widthCm * 10,
              prev.depthCm * 10,
              prev.heightCm * 10,
            );
            const clamped = clampPositionToSafeZone(
              layer,
              layer.posXPercent,
              layer.posYPercent,
              dims.widthMm,
              dims.heightMm,
              mat.safeMarginMm,
            );
            return { ...layer, ...clamped };
          })
        : prev.layers;

      return {
        ...prev,
        modelSlug: nextModelSlug,
        materialCode: mat.code,
        qty: nextQty,
        layers: nextLayers,
      };
    });
  };

  const selectLayer = (id: string) => {
    setState((prev) => {
      const target = prev.layers.find((l) => l.id === id);
      if (!target) return prev;
      return {
        ...prev,
        selectedLayerId: id,
        activeCamera: target.face,
      };
    });
  };

  const updateLayer = (id: string, patch: Partial<StudioLayer>) => {
    setState((prev) => {
      const mat = getMaterialByCode(prev.materialCode) ?? DEFAULT_MATERIALS[0]!;
      let nextCamera = prev.activeCamera;

      const nextLayers = prev.layers.map((layer) => {
        if (layer.id !== id) return layer;
        const merged = { ...layer, ...patch } as StudioLayer;
        if (patch.face) {
          nextCamera = patch.face;
        }

        const shouldClamp =
          prev.clampToSafeZone &&
          (patch.posXPercent !== undefined ||
            patch.posYPercent !== undefined ||
            patch.sizePercent !== undefined ||
            patch.face !== undefined);

        if (shouldClamp) {
          const dims = getFaceDimensionsMm(
            merged.face,
            prev.widthCm * 10,
            prev.depthCm * 10,
            prev.heightCm * 10,
          );
          const clamped = clampPositionToSafeZone(
            merged,
            merged.posXPercent,
            merged.posYPercent,
            dims.widthMm,
            dims.heightMm,
            mat.safeMarginMm,
          );
          return { ...merged, ...clamped };
        }

        return merged;
      });

      return {
        ...prev,
        layers: nextLayers,
        activeCamera: nextCamera,
      };
    });
  };

  const addTextLayer = (preferredFace?: FaceKey) => {
    if (state.layers.length >= MAX_LAYERS) {
      toast.warning(`Limite máximo de ${MAX_LAYERS} personalizações por caixa atingido.`);
      return;
    }
    const face = preferredFace ?? selectedLayer?.face ?? 'top';
    const newId = nextLayerId('txt');
    const posY = suggestPositionOnFace(state.layers, face);

    const draft: StudioTextLayer = {
      kind: 'text',
      id: newId,
      face,
      text: 'Novo Texto',
      fontId: 'playfair',
      style: 'fill',
      sizePercent: 75,
      posXPercent: 50,
      posYPercent: posY,
      rotationDeg: 0,
    };

    const dims = getFaceDimensionsMm(
      face,
      state.widthCm * 10,
      state.depthCm * 10,
      state.heightCm * 10,
    );
    const clamped = state.clampToSafeZone
      ? clampPositionToSafeZone(
          draft,
          50,
          posY,
          dims.widthMm,
          dims.heightMm,
          activeMaterial.safeMarginMm,
        )
      : { posXPercent: 50, posYPercent: posY };

    setState((prev) => ({
      ...prev,
      layers: [...prev.layers, { ...draft, ...clamped }],
      selectedLayerId: newId,
      activeCamera: face,
    }));
  };

  const uploadLogoLayer = (file: File, targetLogoId?: string) => {
    const isSvg = file.name.toLowerCase().endsWith('.svg') || file.type === 'image/svg+xml';

    if (!targetLogoId && state.layers.length >= MAX_LAYERS) {
      toast.warning(`Limite máximo de ${MAX_LAYERS} personalizações por caixa atingido.`);
      return;
    }

    if (isSvg) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const svgText = String(ev.target?.result ?? '');
        const parsed = parseSvgToNormalizedPaths(svgText);
        const previewDataUrl = createSvgThumbnailDataUrl(svgText);
        const logoIndex = state.layers.filter((l) => l.kind === 'logo').length + 1;
        const displayName = formatFriendlyLogoName(file.name, logoIndex);
        if (targetLogoId) {
          rasterImagesRef.current.delete(targetLogoId);
          updateLayer(targetLogoId, {
            fileName: file.name,
            displayName,
            previewDataUrl,
            recommendedMode: undefined,
            recommendationReason: undefined,
            hasDarkBackground: false,
            suggestAiClean: false,
            sourceType: 'svg',
            paths: parsed.paths,
            aspect: parsed.aspect,
            segCount: parsed.segCount,
            isHighComplexity: parsed.isHighComplexity,
          });
          return;
        }

        const face = selectedLayer?.face ?? 'top';
        const newId = nextLayerId('logo');
        const posY = suggestPositionOnFace(state.layers, face);
        const draft: StudioLogoLayer = {
          kind: 'logo',
          id: newId,
          face,
          fileName: file.name,
          displayName,
          previewDataUrl,
          sourceType: 'svg',
          paths: parsed.paths,
          aspect: parsed.aspect,
          segCount: parsed.segCount,
          isHighComplexity: parsed.isHighComplexity,
          style: 'line',
          mode: 'smart',
          sizePercent: 45,
          posXPercent: 50,
          posYPercent: posY,
          rotationDeg: 0,
          threshold: 160,
          smoothEps: 1.2,
          invert: false,
        };
        const dims = getFaceDimensionsMm(
          face,
          state.widthCm * 10,
          state.depthCm * 10,
          state.heightCm * 10,
        );
        const clamped = state.clampToSafeZone
          ? clampPositionToSafeZone(
              draft,
              50,
              posY,
              dims.widthMm,
              dims.heightMm,
              activeMaterial.safeMarginMm,
            )
          : { posXPercent: 50, posYPercent: posY };

        setState((prev) => ({
          ...prev,
          layers: [...prev.layers, { ...draft, ...clamped }],
          selectedLayerId: newId,
          activeCamera: face,
        }));
      };
      reader.readAsText(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const analysis = analyzeImageElement(img);
        const initialInvert = analysis.hasDarkBackground && analysis.mode === 'bw';
        const previewDataUrl = createRasterThumbnailDataUrl(img);
        const logoIndex = state.layers.filter((l) => l.kind === 'logo').length + 1;
        const displayName = formatFriendlyLogoName(file.name, logoIndex);
        const vec = vectorizeImageElement(img, {
          mode: analysis.mode,
          threshold: 160,
          smoothEps: 1.2,
          invert: initialInvert,
        });

        if (targetLogoId) {
          rasterImagesRef.current.set(targetLogoId, img);
          originalRasterImagesRef.current.delete(targetLogoId);
          updateLayer(targetLogoId, {
            fileName: file.name,
            displayName,
            previewDataUrl,
            recommendedMode: analysis.mode,
            recommendationReason: analysis.reason,
            hasDarkBackground: analysis.hasDarkBackground,
            suggestAiClean: analysis.suggestAiClean,
            sourceType: 'raster',
            paths: vec.paths,
            aspect: vec.aspect,
            segCount: vec.segCount,
            isHighComplexity: vec.isHighComplexity,
            style: 'fill',
            mode: analysis.mode,
            invert: initialInvert,
            hasAiCleanedOriginal: false,
          });
          return;
        }

        const face = selectedLayer?.face ?? 'top';
        const newId = nextLayerId('logo');
        rasterImagesRef.current.set(newId, img);
        const posY = suggestPositionOnFace(state.layers, face);

        const draft: StudioLogoLayer = {
          kind: 'logo',
          id: newId,
          face,
          fileName: file.name,
          displayName,
          previewDataUrl,
          recommendedMode: analysis.mode,
          recommendationReason: analysis.reason,
          hasDarkBackground: analysis.hasDarkBackground,
          suggestAiClean: analysis.suggestAiClean,
          sourceType: 'raster',
          paths: vec.paths,
          aspect: vec.aspect,
          segCount: vec.segCount,
          isHighComplexity: vec.isHighComplexity,
          style: 'fill',
          mode: analysis.mode,
          sizePercent: 45,
          posXPercent: 50,
          posYPercent: posY,
          rotationDeg: 0,
          threshold: 160,
          smoothEps: 1.2,
          invert: initialInvert,
          hasAiCleanedOriginal: false,
        };
        const dims = getFaceDimensionsMm(
          face,
          state.widthCm * 10,
          state.depthCm * 10,
          state.heightCm * 10,
        );
        const clamped = state.clampToSafeZone
          ? clampPositionToSafeZone(
              draft,
              50,
              posY,
              dims.widthMm,
              dims.heightMm,
              activeMaterial.safeMarginMm,
            )
          : { posXPercent: 50, posYPercent: posY };

        setState((prev) => ({
          ...prev,
          layers: [...prev.layers, { ...draft, ...clamped }],
          selectedLayerId: newId,
          activeCamera: face,
        }));
      };
      img.src = String(ev.target?.result ?? '');
    };
    reader.readAsDataURL(file);
  };

  const retraceRasterLayer = (
    layerId: string,
    patch: Partial<{ mode: VectorizeMode; threshold: number; smoothEps: number; invert: boolean }>,
  ) => {
    const existingTimer = retraceTimersRef.current.get(layerId);
    if (existingTimer) {
      clearTimeout(existingTimer);
      retraceTimersRef.current.delete(layerId);
    }

    const immediate = patch.mode !== undefined || patch.invert !== undefined;

    if (immediate) {
      setState((prev) => ({
        ...prev,
        layers: prev.layers.map((layer) => {
          if (layer.id !== layerId || layer.kind !== 'logo') return layer;
          const nextMode = patch.mode ?? layer.mode;
          const nextThresh = patch.threshold ?? layer.threshold;
          const nextSmooth = patch.smoothEps ?? layer.smoothEps;
          const nextInvert = patch.invert ?? layer.invert;

          const img = rasterImagesRef.current.get(layerId);
          if (!img) {
            return {
              ...layer,
              mode: nextMode,
              threshold: nextThresh,
              smoothEps: nextSmooth,
              invert: nextInvert,
            };
          }

          const vec = vectorizeImageElement(img, {
            mode: nextMode,
            threshold: nextThresh,
            smoothEps: nextSmooth,
            invert: nextInvert,
          });

          return {
            ...layer,
            mode: nextMode,
            threshold: nextThresh,
            smoothEps: nextSmooth,
            invert: nextInvert,
            paths: vec.paths,
            aspect: vec.aspect,
            segCount: vec.segCount,
            isHighComplexity: vec.isHighComplexity,
          };
        }),
      }));
      return;
    }

    // Atualiza parâmetros imediatamente para fluidez do slider e vetoriza após debounce de 110ms
    setState((prev) => ({
      ...prev,
      layers: prev.layers.map((layer) => {
        if (layer.id !== layerId || layer.kind !== 'logo') return layer;
        return {
          ...layer,
          mode: patch.mode ?? layer.mode,
          threshold: patch.threshold ?? layer.threshold,
          smoothEps: patch.smoothEps ?? layer.smoothEps,
          invert: patch.invert ?? layer.invert,
        };
      }),
    }));

    const timer = setTimeout(() => {
      retraceTimersRef.current.delete(layerId);
      const img = rasterImagesRef.current.get(layerId);
      if (!img) return;

      setState((prev) => ({
        ...prev,
        layers: prev.layers.map((layer) => {
          if (layer.id !== layerId || layer.kind !== 'logo') return layer;
          const vec = vectorizeImageElement(img, {
            mode: layer.mode,
            threshold: layer.threshold,
            smoothEps: layer.smoothEps,
            invert: layer.invert,
          });
          return {
            ...layer,
            paths: vec.paths,
            aspect: vec.aspect,
            segCount: vec.segCount,
            isHighComplexity: vec.isHighComplexity,
          };
        }),
      }));
    }, 110);

    retraceTimersRef.current.set(layerId, timer);
  };

  const duplicateLayer = (id: string) => {
    if (state.layers.length >= MAX_LAYERS) {
      toast.warning(`Limite máximo de ${MAX_LAYERS} personalizações por caixa atingido.`);
      return;
    }
    const source = state.layers.find((l) => l.id === id);
    if (!source) return;

    const newId = nextLayerId(source.kind === 'text' ? 'txt' : 'logo');
    if (source.kind === 'logo') {
      const img = rasterImagesRef.current.get(source.id);
      if (img) rasterImagesRef.current.set(newId, img);
      const origImg = originalRasterImagesRef.current.get(source.id);
      if (origImg) originalRasterImagesRef.current.set(newId, origImg);
    }

    const dims = getFaceDimensionsMm(
      source.face,
      state.widthCm * 10,
      state.depthCm * 10,
      state.heightCm * 10,
    );
    const desiredY = source.posYPercent < 55 ? source.posYPercent + 22 : source.posYPercent - 22;
    const clamped = state.clampToSafeZone
      ? clampPositionToSafeZone(
          source,
          50,
          desiredY,
          dims.widthMm,
          dims.heightMm,
          activeMaterial.safeMarginMm,
        )
      : { posXPercent: 50, posYPercent: desiredY };

    const copy: StudioLayer = {
      ...source,
      id: newId,
      ...clamped,
    };

    setState((prev) => ({
      ...prev,
      layers: [...prev.layers, copy],
      selectedLayerId: newId,
    }));
  };

  const removeLayer = (id: string) => {
    const timer = retraceTimersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      retraceTimersRef.current.delete(id);
    }
    rasterImagesRef.current.delete(id);
    originalRasterImagesRef.current.delete(id);
    setState((prev) => {
      const remaining = prev.layers.filter((l) => l.id !== id);
      const nextSelected =
        prev.selectedLayerId === id ? (remaining[0]?.id ?? null) : prev.selectedLayerId;
      return {
        ...prev,
        layers: remaining,
        selectedLayerId: nextSelected,
      };
    });
  };

  const arrangeFaceStack = (face: FaceKey) => {
    setState((prev) => {
      const onFace = prev.layers.filter((l) => l.face === face);
      if (onFace.length < 2) return prev;

      const mat = getMaterialByCode(prev.materialCode) ?? DEFAULT_MATERIALS[0]!;
      const dims = getFaceDimensionsMm(
        face,
        prev.widthCm * 10,
        prev.depthCm * 10,
        prev.heightCm * 10,
      );
      const bounds = getSafeZoneBoundsPct(dims.widthMm, dims.heightMm, mat.safeMarginMm);
      const span = bounds.maxY - bounds.minY;

      const slotMap = new Map<string, number>();
      onFace.forEach((layer, index) => {
        const yPct = bounds.minY + ((index + 0.5) / onFace.length) * span;
        slotMap.set(layer.id, yPct);
      });

      return {
        ...prev,
        layers: prev.layers.map((layer) => {
          const targetY = slotMap.get(layer.id);
          if (targetY === undefined) return layer;
          const clamped = clampPositionToSafeZone(
            layer,
            50,
            targetY,
            dims.widthMm,
            dims.heightMm,
            mat.safeMarginMm,
          );
          return { ...layer, ...clamped };
        }),
      };
    });
  };

  /**
   * Exporta a imagem raster original (ou atual) em até 1536px para envio à IA,
   * com fallback automático para JPEG 0.92 caso o PNG ultrapasse 2,4 MB em base64.
   */
  const getRasterLayerDataUrl = (layerId: string): string | null => {
    const img =
      originalRasterImagesRef.current.get(layerId) ?? rasterImagesRef.current.get(layerId);
    if (!img) return null;
    const maxDim = 1536;
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const pngUrl = canvas.toDataURL('image/png');
    if (pngUrl.length <= 2_400_000) return pngUrl;
    return canvas.toDataURL('image/jpeg', 0.92);
  };

  /**
   * Aplica a arte limpa retornada pela IA preservando a imagem original para reversão em 1 clique.
   */
  const applyCleanedRasterImage = async (layerId: string, imageUrl: string): Promise<void> => {
    await new Promise<void>((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const currentImg = rasterImagesRef.current.get(layerId);
        if (currentImg && !originalRasterImagesRef.current.has(layerId)) {
          originalRasterImagesRef.current.set(layerId, currentImg);
        }
        rasterImagesRef.current.set(layerId, img);
        const previewDataUrl = createRasterThumbnailDataUrl(img);
        const vec = vectorizeImageElement(img, {
          mode: 'bw',
          threshold: 165,
          smoothEps: 0.9,
          invert: false,
        });
        updateLayer(layerId, {
          sourceType: 'raster',
          previewDataUrl,
          recommendedMode: 'bw',
          recommendationReason: 'Arte limpa pela IA para corte/gravação nítida.',
          hasDarkBackground: false,
          suggestAiClean: false,
          style: 'fill',
          mode: 'bw',
          threshold: 165,
          smoothEps: 0.9,
          invert: false,
          hasAiCleanedOriginal: originalRasterImagesRef.current.has(layerId),
          paths: vec.paths,
          aspect: vec.aspect,
          segCount: vec.segCount,
          isHighComplexity: vec.isHighComplexity,
        });
        resolve();
      };
      img.onerror = () => reject(new Error('Falha ao carregar imagem limpa gerada pela IA.'));
      img.src = imageUrl;
    });
  };

  /**
   * Restaura a imagem raster original anterior à limpeza por IA.
   */
  const revertCleanedRasterImage = (layerId: string): void => {
    const origImg = originalRasterImagesRef.current.get(layerId);
    if (!origImg) return;

    rasterImagesRef.current.set(layerId, origImg);
    originalRasterImagesRef.current.delete(layerId);
    const analysis = analyzeImageElement(origImg);
    const previewDataUrl = createRasterThumbnailDataUrl(origImg);
    const vec = vectorizeImageElement(origImg, {
      mode: analysis.mode,
      threshold: 160,
      smoothEps: 1.2,
      invert: false,
    });
    updateLayer(layerId, {
      sourceType: 'raster',
      previewDataUrl,
      recommendedMode: analysis.mode,
      recommendationReason: analysis.reason,
      hasDarkBackground: analysis.hasDarkBackground,
      suggestAiClean: analysis.suggestAiClean,
      style: 'fill',
      mode: analysis.mode,
      threshold: 160,
      smoothEps: 1.2,
      invert: false,
      hasAiCleanedOriginal: false,
      paths: vec.paths,
      aspect: vec.aspect,
      segCount: vec.segCount,
      isHighComplexity: vec.isHighComplexity,
    });
    toast.info('Imagem original restaurada.');
  };

  return {
    state,
    setState,
    editingItemId,
    compatibleMaterials,
    activeMaterial,
    selectedLayer,
    evaluation,
    setMaterial,
    selectLayer,
    updateLayer,
    addTextLayer,
    uploadLogoLayer,
    retraceRasterLayer,
    duplicateLayer,
    removeLayer,
    arrangeFaceStack,
    getRasterLayerDataUrl,
    applyCleanedRasterImage,
    revertCleanedRasterImage,
  };
}
