'use client';

import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { VectorizeMode } from '../lib/raster-vectorizer';
import type { LogoRenderStyle, StudioLogoLayer } from '../types';

export interface LogoPanelProps {
  layer: StudioLogoLayer;
  faceWidthCm?: number;
  faceHeightCm?: number;
  onPatch: (patch: Partial<StudioLogoLayer>) => void;
  onRetraceRaster: (
    patch: Partial<{ mode: VectorizeMode; threshold: number; smoothEps: number; invert: boolean }>,
  ) => void;
  isCleaningAi?: boolean;
  onCleanWithAi?: () => void;
  onRevertAiLogo?: () => void;
}

const RASTER_MODE_OPTIONS: readonly { value: VectorizeMode; label: string }[] = [
  { value: 'smart', label: 'Automático' },
  { value: 'color', label: 'Brasão 3D' },
  { value: 'bw', label: 'P&B' },
];

const TRACE_STRENGTH_PRESETS: readonly {
  id: string;
  label: string;
  threshold: number;
  smoothEps: number;
  isDefault?: boolean;
}[] = [
  { id: 'thin', label: 'Mais fino', threshold: 125, smoothEps: 1.4 },
  { id: 'balanced', label: 'Equilibrado', threshold: 160, smoothEps: 1.2, isDefault: true },
  { id: 'strong', label: 'Mais forte', threshold: 200, smoothEps: 0.9 },
];

export function LogoPanel({
  layer,
  faceWidthCm,
  faceHeightCm,
  onPatch,
  onRetraceRaster,
  isCleaningAi = false,
  onCleanWithAi,
  onRevertAiLogo,
}: LogoPanelProps) {
  const hasFaceDims =
    typeof faceWidthCm === 'number' &&
    typeof faceHeightCm === 'number' &&
    faceWidthCm > 0 &&
    faceHeightCm > 0;
  let logoWcm = 0;
  let logoHcm = 0;
  if (hasFaceDims) {
    const pct = layer.sizePercent / 100;
    const maxW = faceWidthCm * pct;
    const maxH = faceHeightCm * pct;
    const safeAspect = Math.max(0.1, layer.aspect || 1);
    logoWcm = maxW;
    logoHcm = logoWcm / safeAspect;
    if (logoHcm > maxH) {
      logoHcm = maxH;
      logoWcm = logoHcm * safeAspect;
    }
  }

  const showSmallDetailWarning =
    hasFaceDims &&
    layer.sourceType === 'raster' &&
    layer.segCount > 2200 &&
    Math.min(logoWcm, logoHcm) < 5.0;

  const shouldHighlightAi = Boolean(layer.isHighComplexity || layer.suggestAiClean);

  return (
    <div className="space-y-3 border-t border-border pt-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge variant={layer.isHighComplexity ? 'warn' : 'ok'}>
          <span className="inline-flex items-center gap-1">
            {layer.isHighComplexity ? (
              <>
                <AlertTriangle className="size-3.5" />
                Arte detalhada — sugerimos limpar com IA
              </>
            ) : (
              <>
                <CheckCircle2 className="size-3.5" />
                Pronta para gravação a laser
              </>
            )}
          </span>
        </Badge>
      </div>

      <label className="block text-xs font-semibold text-muted">
        <span className="flex flex-wrap items-baseline justify-between gap-1">
          <span className="font-bold text-ink">Tamanho na Face</span>
          <span className="tabular-nums">
            {layer.sizePercent}%
            {hasFaceDims
              ? ` (~${logoWcm.toFixed(1).replace('.', ',')} × ${logoHcm.toFixed(1).replace('.', ',')} cm)`
              : ''}
          </span>
        </span>
        <input
          type="range"
          min={15}
          max={88}
          value={layer.sizePercent}
          onChange={(e) => onPatch({ sizePercent: Number(e.target.value) })}
          className="mt-2 w-full accent-ink"
        />
      </label>

      {showSmallDetailWarning ? (
        <div className="flex items-start gap-2 rounded-xl bg-status-warn-bg px-3 py-2 text-xs font-semibold text-status-warn-fg">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>
            Arte com muitos detalhes em menos de 5 cm pode perder nitidez no laser. Aumente o
            tamanho na face ou envie um arquivo .SVG.
          </span>
        </div>
      ) : null}

      {layer.sourceType === 'raster' ? (
        <div className="space-y-1.5">
          <span className="block text-xs font-bold text-ink">Leitura da imagem</span>
          <div className="grid grid-cols-3 gap-1.5">
            {RASTER_MODE_OPTIONS.map((opt) => {
              const isActive = layer.mode === opt.value;
              const isRecommended = layer.recommendedMode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onRetraceRaster({ mode: opt.value })}
                  className={`relative flex min-h-10 items-center justify-center gap-1 rounded-xl border px-2 text-xs font-bold transition-colors cursor-pointer ${
                    isActive
                      ? 'border-ink bg-ink text-white'
                      : 'border-border bg-surface text-ink hover:border-ink/40'
                  }`}
                >
                  <span>{opt.label}</span>
                  {isRecommended ? (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[9px] font-extrabold ${
                        isActive ? 'bg-white/20 text-white' : 'bg-status-ok-bg text-status-ok-fg'
                      }`}
                    >
                      Ideal
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
          {layer.recommendationReason ? (
            <p className="text-[11px] text-muted">{layer.recommendationReason}</p>
          ) : null}
        </div>
      ) : null}

      {layer.sourceType === 'raster' && onCleanWithAi ? (
        <div className="space-y-1.5">
          <Button
            type="button"
            variant={shouldHighlightAi ? 'primary' : 'outline'}
            size="sm"
            isFullWidth
            isLoading={isCleaningAi}
            onClick={onCleanWithAi}
            className="min-h-10"
          >
            <Sparkles className="size-3.5" />
            {isCleaningAi
              ? 'Limpando arte com IA...'
              : shouldHighlightAi
                ? 'Limpar Brasão para Laser (IA)'
                : 'Limpar fundo/degradê com IA'}
          </Button>
          {layer.hasAiCleanedOriginal && onRevertAiLogo ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              isFullWidth
              onClick={onRevertAiLogo}
              className="min-h-10"
            >
              <RotateCcw className="size-3.5" />
              Reverter para imagem original
            </Button>
          ) : null}
        </div>
      ) : null}

      <details className="group rounded-xl border border-border bg-surface px-3 py-2">
        <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between gap-2 text-xs font-bold text-ink">
          <span className="inline-flex items-center gap-1.5">
            <SlidersHorizontal className="size-3.5 text-kraft" />
            Ajuste fino do desenho
          </span>
          <ChevronDown className="size-4 text-muted transition-transform group-open:rotate-180" />
        </summary>

        <div className="mt-2.5 space-y-3 border-t border-border pt-2.5">
          <div>
            <span className="mb-1.5 block text-xs font-bold text-muted">Acabamento</span>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { value: 'fill', label: 'Preenchido' },
                  { value: 'line', label: 'Contorno fino' },
                ] as { value: LogoRenderStyle; label: string }[]
              ).map((opt) => {
                const active = layer.style === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onPatch({ style: opt.value })}
                    className={`min-h-9 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? 'border-ink bg-ink text-white'
                        : 'border-border bg-surface-subtle text-ink hover:border-ink/40'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {layer.sourceType === 'raster' ? (
            <>
              <div>
                <span className="mb-1.5 block text-xs font-bold text-muted">
                  Intensidade do traço
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {TRACE_STRENGTH_PRESETS.map((preset) => {
                    const isActive =
                      Math.abs(layer.threshold - preset.threshold) <= 15 &&
                      Math.abs(layer.smoothEps - preset.smoothEps) <= 0.25;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          onRetraceRaster({
                            threshold: preset.threshold,
                            smoothEps: preset.smoothEps,
                          })
                        }
                        className={`flex min-h-9 items-center justify-center gap-1 rounded-lg border px-2 text-[11px] font-bold transition-colors cursor-pointer ${
                          isActive
                            ? 'border-ink bg-ink text-white'
                            : 'border-border bg-surface-subtle text-ink hover:border-ink/40'
                        }`}
                      >
                        <span>{preset.label}</span>
                        {preset.isDefault && !isActive ? (
                          <span className="text-[9px] text-status-ok-fg">• Ideal</span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex min-h-9 cursor-pointer items-center justify-between gap-2 text-xs font-semibold text-ink">
                <span className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={layer.invert}
                    onChange={(e) => onRetraceRaster({ invert: e.target.checked })}
                    className="size-4 accent-ink"
                  />
                  <span>Inverter cores (fundo escuro)</span>
                </span>
                {layer.hasDarkBackground ? (
                  <span className="rounded-full bg-status-ok-bg px-2 py-0.5 text-[10px] font-bold text-status-ok-fg">
                    Recomendado
                  </span>
                ) : null}
              </label>
            </>
          ) : null}

          <div>
            <div className="mb-1 flex items-center justify-between text-xs font-semibold text-muted">
              <span>Rotação</span>
              <div className="flex items-center gap-1">
                {[-90, 0, 90].map((deg) => (
                  <button
                    key={deg}
                    type="button"
                    onClick={() => onPatch({ rotationDeg: deg })}
                    className={`rounded border px-1.5 py-0.5 text-[10px] font-bold cursor-pointer ${
                      layer.rotationDeg === deg
                        ? 'border-ink bg-ink text-white'
                        : 'border-border bg-surface-subtle text-ink'
                    }`}
                  >
                    {deg}°
                  </button>
                ))}
              </div>
            </div>
            <input
              type="range"
              min={-180}
              max={180}
              value={layer.rotationDeg}
              onChange={(e) => onPatch({ rotationDeg: Number(e.target.value) })}
              className="w-full accent-ink"
            />
          </div>
        </div>
      </details>
    </div>
  );
}
LogoPanel.displayName = 'LogoPanel';
