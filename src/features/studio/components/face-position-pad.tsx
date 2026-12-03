'use client';

import { Image as ImageIcon, Move, Sparkles, Type } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FaceKey, MaterialSpec } from '@/lib/cad/types';
import {
  clampPositionToSafeZone,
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
  isClampEnabled: boolean;
  onSelectLayer: (id: string) => void;
  onMoveLayer: (id: string, posXPercent: number, posYPercent: number) => void;
  onArrangeStack: (face: FaceKey) => void;
}

const ALIGN_BUTTONS: readonly { preset: QuickAlignPreset; label: string }[] = [
  { preset: 'top', label: 'Topo' },
  { preset: 'center', label: 'Centro' },
  { preset: 'bottom', label: 'Base' },
  { preset: 'left', label: 'Esq.' },
  { preset: 'right', label: 'Dir.' },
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
  isClampEnabled,
  onSelectLayer,
  onMoveLayer,
  onArrangeStack,
}: FacePositionPadProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const draggingIdRef = useRef<string | null>(null);
  const lastEmitAtRef = useRef(0);
  const pendingEmitRef = useRef<{ id: string; x: number; y: number } | null>(null);
  const emitTimerRef = useRef<number | null>(null);
  const [dragPreview, setDragPreview] = useState<{ id: string; x: number; y: number } | null>(null);

  useEffect(() => {
    return () => {
      if (emitTimerRef.current !== null) {
        window.clearTimeout(emitTimerRef.current);
      }
    };
  }, []);

  const dims = getFaceDimensionsMm(face, widthCm * 10, depthCm * 10, heightCm * 10);
  const bounds = getSafeZoneBoundsPct(dims.widthMm, dims.heightMm, material.safeMarginMm);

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

    // Snap magnético suave para o centro exato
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

  const aspectRatio = Math.max(0.45, Math.min(2.8, dims.widthMm / Math.max(1, dims.heightMm)));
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

  return (
    <div className="space-y-2.5 rounded-2xl border border-border bg-surface-subtle p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-bold text-ink">
          <Move className="size-3.5 text-kraft" />
          Posicionar em {FACE_LABELS[face]} ({(dims.widthMm / 10).toFixed(1)}×
          {(dims.heightMm / 10).toFixed(1)} cm)
        </span>
        <span className="font-semibold text-status-ok-fg">
          Margem segura {(material.safeMarginMm / 10).toFixed(1).replace('.', ',')} cm
        </span>
      </div>

      <div className="flex justify-center">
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
          style={{ aspectRatio: String(aspectRatio), backgroundColor: material.swatchHex }}
          className="relative max-h-52 w-full overflow-hidden rounded-xl border-2 border-ink/25 select-none touch-none shadow-inner"
        >
          {/* Retângulo da Área Segura (Safe Zone) */}
          <div
            style={{
              left: `${bounds.minX}%`,
              top: `${bounds.minY}%`,
              width: `${bounds.maxX - bounds.minX}%`,
              height: `${bounds.maxY - bounds.minY}%`,
            }}
            className="pointer-events-none absolute rounded-md border border-dashed border-cta/75 bg-white/5"
          />

          {/* Linhas-guia centrais */}
          <div
            className={`pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 ${
              isCenteredX ? 'bg-cta/80' : 'bg-black/10'
            }`}
          />
          <div
            className={`pointer-events-none absolute inset-x-0 top-1/2 h-px -translate-y-1/2 ${
              isCenteredY ? 'bg-cta/80' : 'bg-black/10'
            }`}
          />

          {/* Itens posicionáveis na face */}
          {layersOnFace.map((layer) => {
            const isSelected = layer.id === selectedLayer?.id;
            const isDraggingThis = dragPreview?.id === layer.id;
            const posX = isDraggingThis ? dragPreview.x : layer.posXPercent;
            const posY = isDraggingThis ? dragPreview.y : layer.posYPercent;
            const previewLabel =
              layer.kind === 'text'
                ? layer.text.trim().split(/\r?\n/)[0] || 'Texto'
                : layer.fileName.replace(/\.[^.]+$/, '');

            return (
              <button
                key={layer.id}
                type="button"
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
                  transform: `translate(-50%, -50%) rotate(${layer.rotationDeg}deg)`,
                }}
                className={`absolute max-w-[82%] cursor-grab rounded-lg px-2.5 py-1 text-center text-[11px] font-extrabold shadow-sm transition-shadow active:cursor-grabbing ${
                  isSelected
                    ? 'z-10 border-2 border-cta bg-surface/92 text-ink ring-2 ring-cta/25'
                    : 'border border-ink/30 bg-surface/75 text-ink/85 hover:bg-surface/90'
                }`}
              >
                <span className="inline-flex max-w-full items-center gap-1 truncate">
                  {layer.kind === 'logo' ? (
                    <ImageIcon className="size-3 shrink-0 text-kraft" />
                  ) : (
                    <Type className="size-3 shrink-0 text-kraft" />
                  )}
                  <span className="truncate">{previewLabel}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap gap-1">
          {ALIGN_BUTTONS.map((btn) => (
            <button
              key={btn.preset}
              type="button"
              disabled={!selectedLayer}
              onClick={() => handleQuickAlign(btn.preset)}
              className="min-h-11 rounded-lg border border-border bg-surface px-2.5 text-[11px] font-bold text-ink transition-[border-color,transform] duration-150 hover:border-ink active:scale-[0.97] disabled:opacity-40 sm:min-h-9 cursor-pointer"
            >
              {btn.label}
            </button>
          ))}
        </div>

        {layersOnFace.length >= 2 ? (
          <button
            type="button"
            onClick={() => onArrangeStack(face)}
            className="inline-flex min-h-11 items-center gap-1 rounded-lg bg-kraft-soft px-2.5 text-[11px] font-extrabold text-kraft-deep transition-[background-color,color,transform] duration-150 hover:bg-kraft hover:text-white active:scale-[0.97] sm:min-h-9 cursor-pointer"
          >
            <Sparkles className="size-3.5" />
            Empilhar Itens
          </button>
        ) : null}
      </div>
    </div>
  );
}
FacePositionPad.displayName = 'FacePositionPad';
