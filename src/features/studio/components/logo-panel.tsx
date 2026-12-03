'use client';

import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  SlidersHorizontal,
  Sparkles,
  Upload,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import type { FaceKey } from '@/lib/cad/types';
import type { VectorizeMode } from '../lib/raster-vectorizer';
import type { LogoRenderStyle, StudioLogoLayer } from '../types';

export interface LogoPanelProps {
  layer: StudioLogoLayer;
  onReplaceFile: (file: File) => void;
  onPatch: (patch: Partial<StudioLogoLayer>) => void;
  onRetraceRaster: (
    patch: Partial<{ mode: VectorizeMode; threshold: number; smoothEps: number; invert: boolean }>,
  ) => void;
  isCleaningAi?: boolean;
  onCleanWithAi?: () => void;
}

export function LogoPanel({
  layer,
  onReplaceFile,
  onPatch,
  onRetraceRaster,
  isCleaningAi = false,
  onCleanWithAi,
}: LogoPanelProps) {
  return (
    <div className="space-y-3 rounded-2xl border border-border bg-surface-subtle p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge variant={layer.isHighComplexity ? 'warn' : 'ok'}>
          <span className="inline-flex items-center gap-1">
            {layer.isHighComplexity ? (
              <>
                <AlertTriangle className="size-3.5" />
                Arte detalhada — recomendamos limpar traço
              </>
            ) : (
              <>
                <CheckCircle2 className="size-3.5" />
                Traço pronto para gravação a laser
              </>
            )}
          </span>
        </Badge>

        <label className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-bold text-ink transition-colors hover:border-ink">
          <Upload className="size-3.5 text-kraft" />
          Trocar arquivo
          <input
            type="file"
            accept=".svg,image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onReplaceFile(file);
              e.target.value = '';
            }}
          />
        </label>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div>
          <label htmlFor={`lface-${layer.id}`} className="mb-1 block text-xs font-bold text-muted">
            Face da Logo
          </label>
          <Select
            id={`lface-${layer.id}`}
            value={layer.face}
            onChange={(e) => onPatch({ face: e.target.value as FaceKey })}
          >
            <option value="top">Na Tampa</option>
            <option value="front">Na Frente</option>
            <option value="back">Atrás</option>
            <option value="right">Lateral Direita</option>
            <option value="left">Lateral Esquerda</option>
          </Select>
        </div>

        <label className="block text-xs font-semibold text-muted">
          <span className="flex justify-between">
            <span>Tamanho na Face</span>
            <span>{layer.sizePercent}%</span>
          </span>
          <input
            type="range"
            min={15}
            max={88}
            value={layer.sizePercent}
            onChange={(e) => onPatch({ sizePercent: Number(e.target.value) })}
            className="mt-2.5 w-full accent-ink"
          />
        </label>
      </div>

      {layer.sourceType === 'raster' && onCleanWithAi ? (
        <div className="rounded-xl border border-border bg-surface p-3">
          <Button
            type="button"
            variant={layer.isHighComplexity ? 'primary' : 'outline'}
            size="sm"
            isFullWidth
            isLoading={isCleaningAi}
            onClick={onCleanWithAi}
          >
            <Sparkles className="size-3.5" />
            {isCleaningAi ? 'Limpando Brasão com IA...' : 'Limpar Brasão para Laser (IA)'}
          </Button>
          <p className="mt-1.5 text-[11px] leading-snug text-muted">
            Remove fundos, degradês e sombras 3D deixando sua logo nítida para gravação (usa 1
            crédito diário).
          </p>
        </div>
      ) : null}

      <details
        open={layer.isHighComplexity}
        className="group rounded-xl border border-border bg-surface px-3 py-2"
      >
        <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between gap-2 text-xs font-bold text-ink">
          <span className="inline-flex items-center gap-1.5">
            <SlidersHorizontal className="size-3.5 text-kraft" />
            Ajustes avançados do traço
          </span>
          <ChevronDown className="size-4 text-muted transition-transform group-open:rotate-180" />
        </summary>

        <div className="mt-2.5 space-y-3 border-t border-border pt-2.5">
          <div>
            <label
              htmlFor={`lstyle-${layer.id}`}
              className="mb-1 block text-xs font-bold text-muted"
            >
              Acabamento da gravação
            </label>
            <Select
              id={`lstyle-${layer.id}`}
              value={layer.style}
              onChange={(e) => onPatch({ style: e.target.value as LogoRenderStyle })}
            >
              <option value="line">Contorno fino (linhas)</option>
              <option value="fill">Gravação preenchida</option>
            </Select>
          </div>

          {layer.sourceType === 'raster' ? (
            <>
              <div>
                <label
                  htmlFor={`lmode-${layer.id}`}
                  className="mb-1 block text-xs font-bold text-muted"
                >
                  Leitura da imagem
                </label>
                <Select
                  id={`lmode-${layer.id}`}
                  value={layer.mode}
                  onChange={(e) => onRetraceRaster({ mode: e.target.value as VectorizeMode })}
                >
                  <option value="smart">Automático (Cores & Degradê)</option>
                  <option value="bw">Logo Simples (Preto e Branco)</option>
                  <option value="color">Brasão / Separação por Cor</option>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs font-semibold text-muted">
                <label className="block">
                  <span className="flex justify-between">
                    <span>Contraste</span>
                    <span>{layer.threshold}</span>
                  </span>
                  <input
                    type="range"
                    min={40}
                    max={235}
                    value={layer.threshold}
                    onChange={(e) => onRetraceRaster({ threshold: Number(e.target.value) })}
                    className="mt-1 w-full accent-ink"
                  />
                </label>
                <label className="block">
                  <span className="flex justify-between">
                    <span>Suavização</span>
                    <span>{layer.smoothEps.toFixed(1)}</span>
                  </span>
                  <input
                    type="range"
                    min={0.4}
                    max={3.5}
                    step={0.2}
                    value={layer.smoothEps}
                    onChange={(e) => onRetraceRaster({ smoothEps: Number(e.target.value) })}
                    className="mt-1 w-full accent-ink"
                  />
                </label>
              </div>

              <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs font-semibold text-ink">
                <input
                  type="checkbox"
                  checked={layer.invert}
                  onChange={(e) => onRetraceRaster({ invert: e.target.checked })}
                  className="size-4 accent-ink"
                />
                Inverter cores (logo clara em fundo escuro)
              </label>
            </>
          ) : null}

          <label className="block text-xs font-semibold text-muted">
            <span className="flex justify-between">
              <span>Rotação</span>
              <span>{layer.rotationDeg}°</span>
            </span>
            <input
              type="range"
              min={-180}
              max={180}
              value={layer.rotationDeg}
              onChange={(e) => onPatch({ rotationDeg: Number(e.target.value) })}
              className="mt-1 w-full accent-ink"
            />
          </label>
        </div>
      </details>
    </div>
  );
}
LogoPanel.displayName = 'LogoPanel';
