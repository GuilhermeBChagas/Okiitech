-- ============================================================================
-- CaixaLab — Fase 5: Storage Público para Outputs de IA e Índice de Custo Diário
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_created_at
  ON public.ai_usage_logs (created_at DESC);

INSERT INTO storage.buckets (id, name, public)
VALUES ('ai-outputs', 'ai-outputs', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS ai_outputs_public_read ON storage.objects;
CREATE POLICY ai_outputs_public_read ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'ai-outputs');
