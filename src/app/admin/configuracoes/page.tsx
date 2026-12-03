import { EmptyState } from '@/components/ui/empty-state';
import { DEFAULT_PRICING_SETTINGS, DEFAULT_SHEET_SETTINGS } from '@/config/app';
import {
  type AiUsageMonitorStats,
  SystemSettingsPanel,
} from '@/features/admin/components/system-settings-panel';
import type { SystemSettingsValues } from '@/features/admin/types';
import { getStartOfUtcDayIso } from '@/lib/ai/ai-guard';
import { getActiveAiProviderMode } from '@/lib/ai/ai-orchestrator';
import { hasPermission, resolveActorFromServer } from '@/lib/rbac/guard';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { createSupabaseServiceRoleClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function AdminSettingsPage() {
  const actor = await resolveActorFromServer();
  if (!hasPermission(actor, 'settings.manage')) {
    return (
      <EmptyState
        title="403 — Acesso Restrito"
        description="Você não possui a permissão settings.manage."
      />
    );
  }

  const values: SystemSettingsValues = {
    paper_sheet_w_mm: DEFAULT_SHEET_SETTINGS.paperSheetWidthMm,
    paper_sheet_h_mm: DEFAULT_SHEET_SETTINGS.paperSheetHeightMm,
    paper_margin_mm: DEFAULT_SHEET_SETTINGS.paperMarginMm,
    mdf_max_w_mm: DEFAULT_SHEET_SETTINGS.mdfMaxWidthMm,
    mdf_max_h_mm: DEFAULT_SHEET_SETTINGS.mdfMaxHeightMm,
    min_text_height_mm: DEFAULT_SHEET_SETTINGS.minTextHeightMm,
    laser_cost_per_min: DEFAULT_PRICING_SETTINGS.laserCostPerMinBrl,
    default_margin_multiplier: DEFAULT_PRICING_SETTINGS.defaultMarginMultiplier,
    packaging_weight_kg: DEFAULT_PRICING_SETTINGS.packagingWeightKg,
    pix_discount_percent: 5,
    ai_daily_limit_per_user: 3,
    ai_daily_budget_brl: 20,
  };

  const aiMonitor: AiUsageMonitorStats = {
    spentTodayBrl: 0,
    studioMockupCalls: 0,
    cleanLogoCalls: 0,
    cachedEntriesCount: 0,
    providerMode: getActiveAiProviderMode(),
  };

  if (isSupabaseConfigured()) {
    try {
      const adminClient = createSupabaseServiceRoleClient();
      const startOfDay = getStartOfUtcDayIso();

      const [settingsRes, logsRes, cacheRes] = await Promise.all([
        adminClient.from('system_settings').select('key, value_json'),
        adminClient
          .from('ai_usage_logs')
          .select('action, estimated_cost_brl')
          .gte('created_at', startOfDay),
        adminClient.from('ai_cache').select('param_hash', { count: 'exact', head: true }),
      ]);

      for (const row of settingsRes.data ?? []) {
        const key = row.key as keyof SystemSettingsValues;
        const num = Number(row.value_json);
        if (key in values && Number.isFinite(num)) {
          values[key] = num;
        }
      }

      for (const log of logsRes.data ?? []) {
        aiMonitor.spentTodayBrl += Number(log.estimated_cost_brl ?? 0);
        if (log.action === 'studio_mockup') aiMonitor.studioMockupCalls += 1;
        if (log.action === 'clean_logo') aiMonitor.cleanLogoCalls += 1;
      }
      aiMonitor.spentTodayBrl = Number(aiMonitor.spentTodayBrl.toFixed(2));
      aiMonitor.cachedEntriesCount = cacheRes.count ?? 0;
    } catch {
      // Fallback seguro
    }
  }

  return <SystemSettingsPanel initialSettings={values} aiMonitor={aiMonitor} />;
}
