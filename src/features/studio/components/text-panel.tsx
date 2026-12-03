'use client';

import { Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { STORE_FONTS } from '@/config/fonts';
import type { FaceKey } from '@/lib/cad/types';
import type { LogoRenderStyle, StudioTextLayer } from '../types';

export interface TextPanelProps {
  layer: StudioTextLayer;
  onPatch: (patch: Partial<StudioTextLayer>) => void;
}

export function TextPanel({ layer, onPatch }: TextPanelProps) {
  return (
    <div className="space-y-3 rounded-2xl border border-border bg-surface-subtle p-3.5">
      <div>
        <label htmlFor={`txt-${layer.id}`} className="mb-1 block text-xs font-bold text-muted">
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

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div>
          <label htmlFor={`font-${layer.id}`} className="mb-1 block text-xs font-bold text-muted">
            Fonte (.TTF da loja)
          </label>
          <Select
            id={`font-${layer.id}`}
            value={layer.fontId}
            onChange={(e) => onPatch({ fontId: e.target.value })}
          >
            {STORE_FONTS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label htmlFor={`face-${layer.id}`} className="mb-1 block text-xs font-bold text-muted">
            Face da Caixa
          </label>
          <Select
            id={`face-${layer.id}`}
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
      </div>

      <div>
        <label htmlFor={`tstyle-${layer.id}`} className="mb-1 block text-xs font-bold text-muted">
          Estilo no 3D
        </label>
        <Select
          id={`tstyle-${layer.id}`}
          value={layer.style}
          onChange={(e) => onPatch({ style: e.target.value as LogoRenderStyle })}
        >
          <option value="line">Linhas Finas (Contorno)</option>
          <option value="fill">Preenchido (Fill Laser)</option>
        </Select>
      </div>

      <div className="grid grid-cols-2 gap-2.5 text-xs font-semibold text-muted">
        <label className="block">
          <span className="flex justify-between">
            <span>Tamanho</span>
            <span>{layer.sizePercent}%</span>
          </span>
          <input
            type="range"
            min={25}
            max={170}
            value={layer.sizePercent}
            onChange={(e) => onPatch({ sizePercent: Number(e.target.value) })}
            className="mt-1 w-full accent-ink"
          />
        </label>

        <label className="block">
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
    </div>
  );
}
TextPanel.displayName = 'TextPanel';
