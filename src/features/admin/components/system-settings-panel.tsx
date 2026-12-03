'use client';

import { Activity, Save, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { updateAdminSettings } from '../services/admin-api';
import type { SystemSettingsValues } from '../types';

export interface AiUsageMonitorStats {
  spentTodayBrl: number;
  studioMockupCalls: number;
  cleanLogoCalls: number;
  cachedEntriesCount: number;
  providerMode: 'gemini' | 'simulator';
}

export interface SystemSettingsPanelProps {
  initialSettings: SystemSettingsValues;
  aiMonitor?: AiUsageMonitorStats;
}

export function SystemSettingsPanel({ initialSettings, aiMonitor }: SystemSettingsPanelProps) {
  const [values, setValues] = useState<SystemSettingsValues>(initialSettings);
  const [isSaving, setIsSaving] = useState(false);

  const patch = (key: keyof SystemSettingsValues, raw: string) => {
    const num = Number(raw);
    setValues((prev) => ({ ...prev, [key]: Number.isFinite(num) ? num : 0 }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      await updateAdminSettings(values);
      toast.success('Configurações da oficina atualizadas!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Falha ao salvar configurações.');
    } finally {
      setIsSaving(false);
    }
  };

  const budgetPct =
    aiMonitor && values.ai_daily_budget_brl > 0
      ? Math.min(100, Math.round((aiMonitor.spentTodayBrl / values.ai_daily_budget_brl) * 100))
      : 100;
  const isCircuitBroken =
    aiMonitor &&
    (values.ai_daily_budget_brl <= 0 || aiMonitor.spentTodayBrl >= values.ai_daily_budget_brl);

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink">
            Configurações da Máquina & Loja
          </h1>
          <p className="mt-1 text-sm text-muted">
            Parâmetros globais de folha, mesa MDF, custos operacionais e teto/monitor de IA.
          </p>
        </div>
        <Button type="submit" variant="primary" isLoading={isSaving}>
          <Save className="size-4" />
          Salvar Tudo
        </Button>
      </div>

      {aiMonitor ? (
        <Card>
          <CardHeader className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-extrabold text-ink">
              <Activity className="size-4 text-kraft" />
              Monitor de Gastos & Proteção de IA (Hoje)
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={aiMonitor.providerMode === 'gemini' ? 'ok' : 'kraft'}>
                <Sparkles className="size-3" />
                {aiMonitor.providerMode === 'gemini' ? 'Gemini API Ativa' : 'Simulador Local'}
              </Badge>
              {isCircuitBroken ? (
                <Badge variant="err">Circuit Breaker Ativo</Badge>
              ) : (
                <Badge variant="ok">Operando Normalmente</Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-border bg-bg p-3">
                <div className="text-[11px] font-bold text-muted">Gasto Hoje / Teto</div>
                <div className="mt-1 text-base font-extrabold text-ink">
                  R$ {aiMonitor.spentTodayBrl.toFixed(2).replace('.', ',')} / R${' '}
                  {values.ai_daily_budget_brl.toFixed(2).replace('.', ',')}
                </div>
              </div>
              <div className="rounded-xl border border-border bg-bg p-3">
                <div className="text-[11px] font-bold text-muted">Fotos Estúdio (Hoje)</div>
                <div className="mt-1 text-base font-extrabold text-ink">
                  {aiMonitor.studioMockupCalls}
                </div>
              </div>
              <div className="rounded-xl border border-border bg-bg p-3">
                <div className="text-[11px] font-bold text-muted">Limpezas Brasão (Hoje)</div>
                <div className="mt-1 text-base font-extrabold text-ink">
                  {aiMonitor.cleanLogoCalls}
                </div>
              </div>
              <div className="rounded-xl border border-border bg-bg p-3">
                <div className="text-[11px] font-bold text-muted">Itens em Cache SHA-256</div>
                <div className="mt-1 text-base font-extrabold text-ink">
                  {aiMonitor.cachedEntriesCount}
                </div>
              </div>
            </div>

            <div className="h-2.5 w-full overflow-hidden rounded-full bg-bg border border-border">
              <div
                className={`h-full transition-all ${isCircuitBroken ? 'bg-cad-cut' : 'bg-cta'}`}
                style={{ width: `${budgetPct}%` }}
              />
            </div>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-muted">
              Área Útil da Folha & Mesa Laser (mm)
            </h2>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Folha Papel Largura (mm)"
              type="number"
              value={values.paper_sheet_w_mm}
              onChange={(e) => patch('paper_sheet_w_mm', e.target.value)}
            />
            <Input
              label="Folha Papel Altura (mm)"
              type="number"
              value={values.paper_sheet_h_mm}
              onChange={(e) => patch('paper_sheet_h_mm', e.target.value)}
            />
            <Input
              label="Margem Segurança Folha (mm)"
              type="number"
              value={values.paper_margin_mm}
              onChange={(e) => patch('paper_margin_mm', e.target.value)}
            />
            <Input
              label="Altura Mín. Texto (mm)"
              type="number"
              step="0.1"
              value={values.min_text_height_mm}
              onChange={(e) => patch('min_text_height_mm', e.target.value)}
            />
            <Input
              label="Mesa MDF Largura Máx. (mm)"
              type="number"
              value={values.mdf_max_w_mm}
              onChange={(e) => patch('mdf_max_w_mm', e.target.value)}
            />
            <Input
              label="Mesa MDF Altura Máx. (mm)"
              type="number"
              value={values.mdf_max_h_mm}
              onChange={(e) => patch('mdf_max_h_mm', e.target.value)}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-muted">
              Precificação, Frete & Proteção de IA
            </h2>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Custo / Minuto Laser (R$)"
              type="number"
              step="0.05"
              value={values.laser_cost_per_min}
              onChange={(e) => patch('laser_cost_per_min', e.target.value)}
            />
            <Input
              label="Multiplicador Margem"
              type="number"
              step="0.05"
              value={values.default_margin_multiplier}
              onChange={(e) => patch('default_margin_multiplier', e.target.value)}
            />
            <Input
              label="Embalagem Desmontada (kg)"
              type="number"
              step="0.01"
              value={values.packaging_weight_kg}
              onChange={(e) => patch('packaging_weight_kg', e.target.value)}
            />
            <Input
              label="Desconto Pix (%)"
              type="number"
              step="1"
              value={values.pix_discount_percent}
              onChange={(e) => patch('pix_discount_percent', e.target.value)}
            />
            <Input
              label="Créditos IA / Usuário / Dia"
              type="number"
              step="1"
              value={values.ai_daily_limit_per_user}
              onChange={(e) => patch('ai_daily_limit_per_user', e.target.value)}
            />
            <Input
              label="Teto Diário Global IA (R$)"
              type="number"
              step="1"
              value={values.ai_daily_budget_brl}
              onChange={(e) => patch('ai_daily_budget_brl', e.target.value)}
            />
          </CardContent>
        </Card>
      </div>
    </form>
  );
}
SystemSettingsPanel.displayName = 'SystemSettingsPanel';
