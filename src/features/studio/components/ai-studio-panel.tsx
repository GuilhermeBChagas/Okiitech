'use client';

import { CheckCircle2, Download, Lock, RefreshCw, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { type AiStatusSummary, STUDIO_MOCKUP_SCENES, type StudioMockupScene } from '@/lib/ai/types';
import {
  type AiGenerationResponse,
  fetchAiStatus,
  generateStudioMockupAi,
} from '../services/studio-ai-service';
import type { StudioState } from '../types';

export interface AiStudioPanelProps {
  studio: StudioState;
  capturePreviewDataUrl: () => string | null;
}

export function AiStudioPanel({ studio, capturePreviewDataUrl }: AiStudioPanelProps) {
  const [status, setStatus] = useState<AiStatusSummary | null>(null);
  const [scene, setScene] = useState<StudioMockupScene>('rustic_table');
  const [isGenerating, setIsGenerating] = useState(false);
  const [result, setResult] = useState<AiGenerationResponse | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const s = await fetchAiStatus();
      setStatus(s);
    } catch {
      // Silencioso em caso de rede instável
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleGenerate = async () => {
    const screenshot = capturePreviewDataUrl();
    if (!screenshot) {
      toast.error('Volte brevemente à aba 3D para capturar o ângulo da embalagem.');
      return;
    }

    setIsGenerating(true);
    try {
      const customizationHash = JSON.stringify(
        studio.layers.map((l) => ({
          k: l.kind,
          f: l.face,
          x: l.posXPercent,
          y: l.posYPercent,
          s: l.sizePercent,
          r: l.rotationDeg,
          t: l.kind === 'text' ? l.text : l.fileName,
        })),
      ).slice(0, 120);

      const res = await generateStudioMockupAi({
        imageDataUrl: screenshot,
        scene,
        modelSlug: studio.modelSlug,
        materialCode: studio.materialCode,
        widthCm: studio.widthCm,
        depthCm: studio.depthCm,
        heightCm: studio.heightCm,
        customizationHash,
      });

      setResult(res);
      setStatus((prev) =>
        prev
          ? {
              ...prev,
              remainingCredits: res.remainingCredits,
              usedToday: Math.max(0, prev.dailyLimit - res.remainingCredits),
            }
          : prev,
      );
      toast.success(
        res.cached
          ? 'Foto recuperada instantaneamente do cache (0 créditos gastos)!'
          : 'Foto realista de estúdio gerada com sucesso!',
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao gerar foto de estúdio.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-ink">Foto Realista de Estúdio (IA)</h3>
          <p className="text-xs text-muted">
            Gera imagem publicitária preservando medidas, material e gravação da prévia 3D.
          </p>
        </div>

        {status ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {process.env.NODE_ENV !== 'production' && status.providerMode === 'simulator' ? (
              <Badge variant="kraft">Simulador Local</Badge>
            ) : null}
            {status.authenticated ? (
              <Badge variant={status.remainingCredits > 0 ? 'ok' : 'warn'}>
                {status.remainingCredits}/{status.dailyLimit} créditos hoje
              </Badge>
            ) : null}
          </div>
        ) : null}
      </div>

      {status && !status.authenticated ? (
        <div className="rounded-2xl border border-border bg-bg p-5 text-center space-y-3">
          <Lock className="mx-auto size-7 text-kraft" />
          <div className="text-sm font-extrabold text-ink">
            Entre na sua conta para gerar fotos com IA
          </div>
          <p className="mx-auto max-w-md text-xs text-muted">
            Você ganha <strong>{status.dailyLimit} créditos gratuitos por dia</strong>{' '}
            compartilhados entre Foto Realista de Estúdio e Limpeza de Brasão.
          </p>
          <Link
            href={`/entrar?next=/estudio/${studio.modelSlug}`}
            className="inline-flex min-h-11 items-center rounded-xl bg-ink px-5 text-xs font-bold text-white"
          >
            Entrar / Criar Conta
          </Link>
        </div>
      ) : status?.isBudgetExhausted ? (
        <div className="rounded-2xl border border-status-warn-bg bg-status-warn-bg/60 p-4 text-xs font-semibold text-status-warn-fg">
          Limite diário global de IA atingido hoje. A prévia 3D interativa gratuita e a compra na
          loja continuam 100% disponíveis.
        </div>
      ) : (
        <>
          <div className="grid gap-2 sm:grid-cols-3">
            {(Object.keys(STUDIO_MOCKUP_SCENES) as StudioMockupScene[]).map((key) => {
              const info = STUDIO_MOCKUP_SCENES[key];
              const isSelected = scene === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setScene(key)}
                  className={`min-h-14 rounded-2xl border-2 p-3 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-ink bg-kraft-soft/55'
                      : 'border-border bg-surface hover:border-kraft'
                  }`}
                >
                  <div className="text-xs font-extrabold text-ink">{info.label}</div>
                  <div className="mt-0.5 text-[11px] leading-snug text-muted">
                    {info.description}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="primary"
              isLoading={isGenerating}
              disabled={status?.remainingCredits === 0 && !result}
              onClick={() => void handleGenerate()}
            >
              <Sparkles className="size-4" />
              {isGenerating ? 'Gerando Foto...' : 'Gerar Foto de Estúdio'}
            </Button>

            {result ? (
              <Button type="button" variant="outline" size="sm" onClick={() => void loadStatus()}>
                <RefreshCw className="size-3.5" />
                Atualizar Créditos
              </Button>
            ) : null}
          </div>

          {result ? (
            <div className="space-y-2.5 rounded-2xl border border-border bg-bg p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge variant={result.cached ? 'ok' : 'kraft'}>
                  {result.cached ? (
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="size-3" />
                      Foto salva (0 créditos)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <Sparkles className="size-3" />
                      Gerado agora
                    </span>
                  )}
                </Badge>
                <a
                  href={result.imageUrl}
                  download={`okiitech-estudio-${scene}.png`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-bold text-ink hover:border-ink"
                >
                  <Download className="size-3.5" />
                  Abrir / Baixar
                </a>
              </div>
              {/* biome-ignore lint/performance/noImgElement: imagem dinâmica retornada pelo Storage local/cloud */}
              <img
                src={result.imageUrl}
                alt={`Foto de estúdio ${STUDIO_MOCKUP_SCENES[scene].label}`}
                className="max-h-80 w-full rounded-xl object-contain bg-surface"
              />
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
AiStudioPanel.displayName = 'AiStudioPanel';
