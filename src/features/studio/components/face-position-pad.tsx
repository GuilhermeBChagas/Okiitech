'use client';

import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  Crosshair,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Lock,
  LockOpen,
  Move,
  Sparkles,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FaceKey, MaterialSpec } from '@/lib/cad/types';
import { drawLogoLayer, drawTextLayer, measureLayerVisualBoxPct } from '../lib/face-layer-renderer';
import {
  clampPositionToSafeZone,
  estimateLayerBoxPct,
  FACE_LABELS,
  getFaceDimensionsMm,
  getQuickAlignPosition,
  getSafeZoneBoundsPct,
  type QuickAlignPreset,
} from '../lib/safe-zone';
import type { StudioLayer } from '../types';

export interface FacePositionPadProps {
  face: FaceKey;
  widthCm: number;
  depthCm: number;
  heightCm: number;
  material: MaterialSpec;
  layersOnFace: readonly StudioLayer[];
  selectedLayer: StudioLayer | null;
  isSafeZoneVisible: boolean;
  isClampEnabled: boolean;
  onToggleSafeZone: () => void;
  onToggleClamp: () => void;
  onSelectLayer: (id: string) => void;
  onMoveLayer: (id: string, posXPercent: number, posYPercent: number) => void;
  onArrangeStack: (face: FaceKey) => void;
}

const HORIZONTAL_ALIGN_BUTTONS: readonly {
  preset: QuickAlignPreset;
  title: string;
  icon: typeof AlignStartVertical;
}[] = [
  { preset: 'left', title: 'Alinhar à esquerda', icon: AlignStartVertical },
  { preset: 'centerX', title: 'Centralizar na horizontal', icon: AlignCenterVertical },
  { preset: 'right', title: 'Alinhar à direita', icon: AlignEndVertical },
];

const VERTICAL_ALIGN_BUTTONS: readonly {
  preset: QuickAlignPreset;
  title: string;
  icon: typeof AlignStartHorizontal;
}[] = [
  { preset: 'top', title: 'Alinhar ao topo', icon: AlignStartHorizontal },
  { preset: 'centerY', title: 'Centralizar na vertical', icon: AlignCenterHorizontal },
  { preset: 'bottom', title: 'Alinhar à base', icon: AlignEndHorizontal },
];

const DRAG_THROTTLE_MS = 40;

export function FacePositionPad({
  face,
  widthCm,
  depthCm,
  heightCm,
  material,
  layersOnFace,
  selectedLayer,
  isSafeZoneVisible,
  isClampEnabled,
  onToggleSafeZone,
  onToggleClamp,
  onSelectLayer,
  onMoveLayer,
  onArrangeStack,
}: FacePositionPadProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingIdRef = useRef<string | null>(null);
  const lastEmitAtRef = useRef(0);
  const pendingEmitRef = useRef<{ id: string; x: number; y: number } | null>(null);
  const emitTimerRef = useRef<number | null>(null);
  const [dragPreview, setDragPreview] = useState<{ id: string; x: number; y: number } | null>(null);
  const [fontsVersion, setFontsVersion] = useState(0);
  const [measuredBoxes, setMeasuredBoxes] = useState<
    Record<string, { widthPct: number; heightPct: number }>
  >({});

  useEffect(() => {
    return () => {
      if (emitTimerRef.current !== null) {
        window.clearTimeout(emitTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const fontSet = typeof document !== 'undefined' ? document.fonts : undefined;
    if (!fontSet) return;
    let active = true;
    const bump = () => {
      if (active) setFontsVersion((v) => v + 1);
    };
    fontSet.ready.then(bump).catch(() => undefined);
    fontSet.addEventListener?.('loadingdone', bump);
    return () => {
      active = false;
      fontSet.removeEventListener?.('loadingdone', bump);
    };
  }, []);

  const dims = getFaceDimensionsMm(face, widthCm * 10, depthCm * 10, heightCm * 10);
  const bounds = getSafeZoneBoundsPct(dims.widthMm, dims.heightMm, material.safeMarginMm);
  const pxPerMm = Math.min(10, 1024 / Math.max(dims.widthMm, dims.heightMm, 1));
  const canvasWidth = Math.max(96, Math.round(dims.widthMm * pxPerMm));
  const canvasHeight = Math.max(96, Math.round(dims.heightMm * pxPerMm));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (canvas.width !== canvasWidth) canvas.width = canvasWidth;
    if (canvas.height !== canvasHeight) canvas.height = canvasHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvasWidth, canvasHeight);
    void fontsVersion;

    for (const layer of layersOnFace) {
      const effectiveLayer =
        dragPreview?.id === layer.id
          ? { ...layer, posXPercent: dragPreview.x, posYPercent: dragPreview.y }
          : layer;
      if (effectiveLayer.kind === 'logo') {
        drawLogoLayer(ctx, effectiveLayer, canvasWidth, canvasHeight, pxPerMm, material.burnHex);
      } else {
        drawTextLayer(
          ctx,
          effectiveLayer,
          canvasWidth,
          canvasHeight,
          pxPerMm,
          material.safeMarginMm,
          material.burnHex,
        );
      }
    }
  }, [
    layersOnFace,
    dragPreview,
    canvasWidth,
    canvasHeight,
    pxPerMm,
    material.safeMarginMm,
    material.burnHex,
    fontsVersion,
  ]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    void fontsVersion;

    const next: Record<string, { widthPct: number; heightPct: number }> = {};
    for (const layer of layersOnFace) {
      next[layer.id] = measureLayerVisualBoxPct(
        ctx,
        layer,
        canvasWidth,
        canvasHeight,
        pxPerMm,
        material.safeMarginMm,
      );
    }

    setMeasuredBoxes((prev) => {
      const prevKeys = Object.keys(prev);
      const nextKeys = Object.keys(next);
      if (
        prevKeys.length === nextKeys.length &&
        nextKeys.every((k) => {
          const prevBox = prev[k];
          const nextBox = next[k];
          return Boolean(
            prevBox &&
              nextBox &&
              Math.abs(prevBox.widthPct - nextBox.widthPct) < 0.05 &&
              Math.abs(prevBox.heightPct - nextBox.heightPct) < 0.05,
          );
        })
      ) {
        return prev;
      }
      return next;
    });
  }, [layersOnFace, canvasWidth, canvasHeight, pxPerMm, material.safeMarginMm, fontsVersion]);

  const computePointerCoords = (
    clientX: number,
    clientY: number,
    layer: StudioLayer,
  ): { x: number; y: number } | null => {
    const pad = padRef.current;
    if (!pad) return null;
    const rect = pad.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    let rawX = ((clientX - rect.left) / rect.width) * 100;
    let rawY = ((clientY - rect.top) / rect.height) * 100;

    if (Math.abs(rawX - 50) <= 1.8) rawX = 50;
    if (Math.abs(rawY - 50) <= 1.8) rawY = 50;

    if (isClampEnabled) {
      const clamped = clampPositionToSafeZone(
        layer,
        rawX,
        rawY,
        dims.widthMm,
        dims.heightMm,
        material.safeMarginMm,
      );
      return { x: clamped.posXPercent, y: clamped.posYPercent };
    }

    return {
      x: Number(Math.max(4, Math.min(96, rawX)).toFixed(1)),
      y: Number(Math.max(4, Math.min(96, rawY)).toFixed(1)),
    };
  };

  const scheduleEmit = (id: string, x: number, y: number) => {
    const now = performance.now();
    if (now - lastEmitAtRef.current >= DRAG_THROTTLE_MS) {
      lastEmitAtRef.current = now;
      pendingEmitRef.current = null;
      if (emitTimerRef.current !== null) {
        window.clearTimeout(emitTimerRef.current);
        emitTimerRef.current = null;
      }
      onMoveLayer(id, x, y);
      return;
    }

    pendingEmitRef.current = { id, x, y };
    if (emitTimerRef.current === null) {
      emitTimerRef.current = window.setTimeout(() => {
        emitTimerRef.current = null;
        const pending = pendingEmitRef.current;
        if (pending) {
          pendingEmitRef.current = null;
          lastEmitAtRef.current = performance.now();
          onMoveLayer(pending.id, pending.x, pending.y);
        }
      }, DRAG_THROTTLE_MS);
    }
  };

  const finishDrag = (pointerId?: number) => {
    if (emitTimerRef.current !== null) {
      window.clearTimeout(emitTimerRef.current);
      emitTimerRef.current = null;
    }
    const pending = pendingEmitRef.current;
    pendingEmitRef.current = null;
    if (pending) {
      lastEmitAtRef.current = performance.now();
      onMoveLayer(pending.id, pending.x, pending.y);
    }
    draggingIdRef.current = null;
    setDragPreview(null);
    if (pointerId !== undefined && padRef.current?.hasPointerCapture(pointerId)) {
      padRef.current.releasePointerCapture(pointerId);
    }
  };

  const handleQuickAlign = (preset: QuickAlignPreset) => {
    if (!selectedLayer) return;
    const pos = getQuickAlignPosition(
      preset,
      selectedLayer,
      dims.widthMm,
      dims.heightMm,
      material.safeMarginMm,
    );
    onMoveLayer(selectedLayer.id, pos.posXPercent, pos.posYPercent);
  };

  // Proporção real da face (sem clamp) para que a prévia nunca distorça em relação ao 3D.
  const aspectRatio = Math.max(0.05, dims.widthMm / Math.max(1, dims.heightMm));
  const activeSelectedX =
    selectedLayer && dragPreview?.id === selectedLayer.id
      ? dragPreview.x
      : selectedLayer?.posXPercent;
  const activeSelectedY =
    selectedLayer && dragPreview?.id === selectedLayer.id
      ? dragPreview.y
      : selectedLayer?.posYPercent;
  const isCenteredX = activeSelectedX !== undefined ? Math.abs(activeSelectedX - 50) < 0.6 : false;
  const isCenteredY = activeSelectedY !== undefined ? Math.abs(activeSelectedY - 50) < 0.6 : false;
  const isDraggingAny = dragPreview !== null;
  const widthLabel = `${(dims.widthMm / 10).toFixed(1).replace('.', ',')} cm`;
  const heightLabel = `${(dims.heightMm / 10).toFixed(1).replace('.', ',')} cm`;
  const orientationHint = face === 'top' ? 'Frente da caixa ↓' : 'Base da caixa ↓';

  return (
    <div className="space-y-2.5 border-t border-border pt-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-bold text-ink">
          <Move className="size-3.5 text-kraft" />
          Posicionar em {FACE_LABELS[face]} ({(dims.widthMm / 10).toFixed(1)}×
          {(dims.heightMm / 10).toFixed(1)} cm)
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-pressed={isSafeZoneVisible}
            onClick={onToggleSafeZone}
            title="Mostrar ou ocultar guia de margem no 3D"
            className={`inline-flex min-h-7 items-center gap-1 rounded-full border px-2 text-[11px] font-semibold transition-colors cursor-pointer ${
              isSafeZoneVisible
                ? 'border-cta/30 bg-status-ok-bg text-status-ok-fg'
                : 'border-border bg-surface text-muted hover:text-ink'
            }`}
          >
            {isSafeZoneVisible ? <Eye className="size-3" /> : <EyeOff className="size-3" />}
            Guia 3D
          </button>

          <button
            type="button"
            aria-pressed={isClampEnabled}
            onClick={onToggleClamp}
            title="Travar arte dentro da margem segura de corte"
            className={`inline-flex min-h-7 items-center gap-1 rounded-full border px-2 text-[11px] font-semibold transition-colors cursor-pointer ${
              isClampEnabled
                ? 'border-cta/30 bg-status-ok-bg text-status-ok-fg'
                : 'border-border bg-surface text-muted hover:text-ink'
            }`}
          >
            {isClampEnabled ? <Lock className="size-3" /> : <LockOpen className="size-3" />}
            Margem {(material.safeMarginMm / 10).toFixed(1).replace('.', ',')} cm
          </button>
        </div>
      </div>

      {/* Prancheta CAD estilo Canva/Figma com réguas externas e prévia em escala real */}
      <div
        style={{
          backgroundImage: 'radial-gradient(circle, rgba(24,24,27,0.11) 1px, transparent 1px)',
          backgroundSize: '14px 14px',
        }}
        className="relative rounded-2xl border border-border bg-[#EAEAE7] px-6 py-4 sm:px-7"
      >
        {/* Cota superior + indicador discreto de centralização durante o arraste */}
        <div className="mb-1.5 flex min-h-4 items-center justify-center gap-2">
          <span className="text-[10px] font-semibold tracking-wide text-muted">{widthLabel}</span>
          {isDraggingAny && isCenteredX && isCenteredY ? (
            <span className="rounded-full bg-cta px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
              Centralizado
            </span>
          ) : null}
        </div>

        <div className="relative flex items-center justify-center">
          {/* Cota lateral rotacionada */}
          <span className="pointer-events-none absolute -left-6 top-1/2 -translate-y-1/2 -rotate-90 whitespace-nowrap text-[10px] font-semibold tracking-wide text-muted">
            {heightLabel}
          </span>

          {/* Face real da caixa (padRef permanece aqui para mapeamento exato 0..100%) */}
          <div
            ref={padRef}
            onPointerMove={(e) => {
              const dragId = draggingIdRef.current;
              if (!dragId) return;
              const target = layersOnFace.find((l) => l.id === dragId);
              if (!target) return;
              const coords = computePointerCoords(e.clientX, e.clientY, target);
              if (!coords) return;
              setDragPreview({ id: target.id, x: coords.x, y: coords.y });
              scheduleEmit(target.id, coords.x, coords.y);
            }}
            onPointerUp={(e) => {
              if (draggingIdRef.current) {
                finishDrag(e.pointerId);
              }
            }}
            onPointerCancel={(e) => {
              if (draggingIdRef.current) {
                finishDrag(e.pointerId);
              }
            }}
            style={{
              aspectRatio: String(aspectRatio),
              // Largura limitada pela altura máxima (14rem) sem quebrar o aspect-ratio.
              width: `min(100%, ${(14 * aspectRatio).toFixed(3)}rem)`,
              backgroundColor: material.swatchHex,
            }}
            className="relative overflow-hidden rounded-lg select-none touch-none shadow-[0_6px_18px_rgba(24,24,27,0.14)] ring-1 ring-black/15"
          >
            {/* Vinco / picote sutil para papelão micro-ondulado */}
            {material.code === 'papelao' ? (
              <div className="pointer-events-none absolute inset-[3px] rounded-[5px] border border-dashed border-ink/20" />
            ) : null}

            {/* Sombreamento sutil nas 4 margens fora da área segura */}
            <div
              style={{ height: `${bounds.minY}%` }}
              className="pointer-events-none absolute inset-x-0 top-0 bg-black/[0.045]"
            />
            <div
              style={{ height: `${Math.max(0, 100 - bounds.maxY)}%` }}
              className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/[0.045]"
            />
            <div
              style={{
                left: 0,
                top: `${bounds.minY}%`,
                width: `${bounds.minX}%`,
                height: `${Math.max(0, bounds.maxY - bounds.minY)}%`,
              }}
              className="pointer-events-none absolute bg-black/[0.045]"
            />
            <div
              style={{
                right: 0,
                top: `${bounds.minY}%`,
                width: `${Math.max(0, 100 - bounds.maxX)}%`,
                height: `${Math.max(0, bounds.maxY - bounds.minY)}%`,
              }}
              className="pointer-events-none absolute bg-black/[0.045]"
            />

            {/* Retângulo da Área Segura (Safe Zone) */}
            <div
              style={{
                left: `${bounds.minX}%`,
                top: `${bounds.minY}%`,
                width: `${bounds.maxX - bounds.minX}%`,
                height: `${bounds.maxY - bounds.minY}%`,
              }}
              className={`pointer-events-none absolute rounded-sm border border-dashed transition-colors ${
                isDraggingAny ? 'border-cta/60' : 'border-ink/25'
              }`}
            />

            {/* Prévia Canvas 2D sincronizada com o motor 3D */}
            <canvas
              ref={canvasRef}
              className="pointer-events-none absolute inset-0 h-full w-full"
            />

            {/* Guias inteligentes: aparecem somente durante o arraste */}
            {isDraggingAny ? (
              <>
                <div
                  className={`pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 ${
                    isCenteredX ? 'bg-cta/85' : 'bg-ink/15'
                  }`}
                />
                <div
                  className={`pointer-events-none absolute inset-x-0 top-1/2 h-px -translate-y-1/2 ${
                    isCenteredY ? 'bg-cta/85' : 'bg-ink/15'
                  }`}
                />
              </>
            ) : null}

            {/* Alças interativas de posicionamento sincronizadas com o Canvas */}
            {layersOnFace.map((layer) => {
              const isSelected = layer.id === selectedLayer?.id;
              const isDraggingThis = dragPreview?.id === layer.id;
              const posX = isDraggingThis ? dragPreview.x : layer.posXPercent;
              const posY = isDraggingThis ? dragPreview.y : layer.posYPercent;
              const rawBox =
                measuredBoxes[layer.id] ?? estimateLayerBoxPct(layer, dims.widthMm, dims.heightMm);
              const box = {
                widthPct: Math.min(98, rawBox.widthPct + 2),
                heightPct: Math.min(98, rawBox.heightPct + 2),
              };
              const previewLabel =
                layer.kind === 'text'
                  ? layer.text.trim().split(/\r?\n/)[0] || 'Texto'
                  : (layer.displayName ?? 'Arte');

              return (
                <button
                  key={layer.id}
                  type="button"
                  aria-label={`Mover ${previewLabel}`}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onSelectLayer(layer.id);
                    draggingIdRef.current = layer.id;
                    setDragPreview({ id: layer.id, x: layer.posXPercent, y: layer.posYPercent });
                    padRef.current?.setPointerCapture(e.pointerId);
                  }}
                  style={{
                    left: `${posX}%`,
                    top: `${posY}%`,
                    width: `${Math.max(8, box.widthPct)}%`,
                    height: `${Math.max(8, box.heightPct)}%`,
                    transform: `translate(-50%, -50%) rotate(${layer.rotationDeg}deg)`,
                  }}
                  className={`group absolute flex min-h-8 min-w-8 cursor-grab items-center justify-center transition-shadow active:cursor-grabbing ${
                    isSelected
                      ? 'z-20 ring-1 ring-cta'
                      : 'z-10 hover:outline hover:outline-1 hover:outline-dashed hover:outline-ink/40'
                  }`}
                >
                  {layer.kind === 'logo' && layer.paths.length === 0 ? (
                    layer.previewDataUrl ? (
                      // biome-ignore lint/performance/noImgElement: miniatura local gerada em canvas
                      <img
                        src={layer.previewDataUrl}
                        alt={previewLabel}
                        draggable={false}
                        className="h-full w-full object-contain pointer-events-none"
                      />
                    ) : (
                      <span className="inline-flex items-center justify-center rounded bg-surface/80 p-1 text-ink/80">
                        <ImageIcon className="size-4" />
                      </span>
                    )
                  ) : null}

                  {/* Alças de seleção nos 4 cantos (estilo Canva/Figma) */}
                  {isSelected ? (
                    <>
                      <span className="pointer-events-none absolute -left-1 -top-1 size-2 rounded-[2px] border border-cta bg-white shadow-xs" />
                      <span className="pointer-events-none absolute -right-1 -top-1 size-2 rounded-[2px] border border-cta bg-white shadow-xs" />
                      <span className="pointer-events-none absolute -bottom-1 -left-1 size-2 rounded-[2px] border border-cta bg-white shadow-xs" />
                      <span className="pointer-events-none absolute -bottom-1 -right-1 size-2 rounded-[2px] border border-cta bg-white shadow-xs" />
                    </>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* Orientação da face */}
        <div className="mt-1.5 text-center text-[10px] font-medium text-muted/90">
          {orientationHint}
        </div>
      </div>

      {/* Barra de alinhamento organizada ocupando toda a linha */}
      <div className="flex w-full flex-wrap items-center gap-2">
        <div className="grid min-w-[110px] flex-1 grid-cols-3 rounded-lg border border-border bg-surface p-0.5">
          {HORIZONTAL_ALIGN_BUTTONS.map((btn) => {
            const Icon = btn.icon;
            return (
              <button
                key={btn.preset}
                type="button"
                disabled={!selectedLayer}
                title={btn.title}
                aria-label={btn.title}
                onClick={() => handleQuickAlign(btn.preset)}
                className="flex min-h-9 w-full items-center justify-center rounded-md text-ink transition-colors hover:bg-kraft-soft active:scale-[0.96] disabled:opacity-40 sm:min-h-8 cursor-pointer"
              >
                <Icon className="size-3.5" />
              </button>
            );
          })}
        </div>

        <div className="grid min-w-[110px] flex-1 grid-cols-3 rounded-lg border border-border bg-surface p-0.5">
          {VERTICAL_ALIGN_BUTTONS.map((btn) => {
            const Icon = btn.icon;
            return (
              <button
                key={btn.preset}
                type="button"
                disabled={!selectedLayer}
                title={btn.title}
                aria-label={btn.title}
                onClick={() => handleQuickAlign(btn.preset)}
                className="flex min-h-9 w-full items-center justify-center rounded-md text-ink transition-colors hover:bg-kraft-soft active:scale-[0.96] disabled:opacity-40 sm:min-h-8 cursor-pointer"
              >
                <Icon className="size-3.5" />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={!selectedLayer}
          onClick={() => handleQuickAlign('center')}
          className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-bold text-ink transition-colors hover:border-ink active:scale-[0.97] disabled:opacity-40 sm:min-h-9 cursor-pointer"
        >
          <Crosshair className="size-3.5 text-kraft" />
          Centro
        </button>

        {layersOnFace.length >= 2 ? (
          <button
            type="button"
            onClick={() => onArrangeStack(face)}
            className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand-soft px-3 text-xs font-bold text-brand-deep transition-colors hover:bg-brand hover:text-white active:scale-[0.97] sm:min-h-9 cursor-pointer"
          >
            <Sparkles className="size-3.5" />
            Empilhar
          </button>
        ) : null}
      </div>
    </div>
  );
}
FacePositionPad.displayName = 'FacePositionPad';
