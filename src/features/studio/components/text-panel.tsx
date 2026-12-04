'use client';

import { ChevronDown, SlidersHorizontal } from 'lucide-react';
import { Textarea } from '@/components/ui/input';
import { STORE_FONTS } from '@/config/fonts';
import type { LogoRenderStyle, StudioTextLayer } from '../types';

export interface TextPanelProps {
  layer: StudioTextLayer;
  onPatch: (patch: Partial<StudioTextLayer>) => void;
}

export function TextPanel({ layer, onPatch }: TextPanelProps) {
  return (
    <div className="space-y-3.5 border-t border-border pt-3.5">
      <div>
        <label htmlFor={`txt-${layer.id}`} className="mb-1 block text-xs font-bold text-ink">
          Mensagem gravada a laser (múltiplas linhas)
        </label>
        <Textarea
          id={`txt-${layer.id}`}
          value={layer.text}
          onChange={(e) => onPatch({ text: e.target.value })}
          placeholder="Escreva sua frase, marca ou data especial"
          maxLength={240}
        />
      </div>

      <div>
        <span className="mb-1.5 block text-xs font-bold text-ink">Escolha o estilo da fonte</span>
        <div className="grid grid-cols-2 gap-2">
          {STORE_FONTS.map((f) => {
            const isSelected = layer.fontId === f.id;
            const shortName = f.label.split(' (')[0] ?? f.label;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => onPatch({ fontId: f.id })}
                className={`flex min-h-12 flex-col justify-center rounded-xl border-2 px-3 py-2 text-left transition-[border-color,background-color,transform] duration-150 active:scale-[0.97] cursor-pointer ${
                  isSelected
                    ? 'border-ink bg-kraft-soft/60'
                    : 'border-border bg-surface hover:border-ink/40'
                }`}
              >
                <span
                  className="block truncate text-sm font-bold leading-tight text-ink"
                  style={{ fontFamily: `"${f.cssFamily}", sans-serif` }}
                >
                  {shortName}
                </span>
                <span className="mt-0.5 block text-[10px] font-semibold text-muted">
                  {f.category}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <label className="block text-xs font-semibold text-muted">
        <span className="flex justify-between">
          <span className="font-bold text-ink">Tamanho do Texto</span>
          <span className="tabular-nums">{layer.sizePercent}%</span>
        </span>
        <input
          type="range"
          min={25}
          max={170}
          value={layer.sizePercent}
          onChange={(e) => onPatch({ sizePercent: Number(e.target.value) })}
          className="mt-1.5 w-full accent-ink"
        />
      </label>

      <details className="group rounded-xl border border-border bg-surface px-3 py-2">
        <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between gap-2 text-xs font-bold text-ink">
          <span className="inline-flex items-center gap-1.5">
            <SlidersHorizontal className="size-3.5 text-kraft" />
            Ajuste fino do texto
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

          <label className="block text-xs font-semibold text-muted">
            <span className="flex justify-between">
              <span>Rotação</span>
              <span>{layer.rotationDeg}°</span>
            </span>
            <input
              type="range"
              min={-45}
              max={45}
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
TextPanel.displayName = 'TextPanel';
