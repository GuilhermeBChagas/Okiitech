-- ============================================================================
-- CaixaLab — Lotes de Corte (Nesting 2D multi-pedidos) com RBAC Default Deny
-- ============================================================================

-- 1. Lote de corte (agrupa itens de pedidos do MESMO material em chapas otimizadas)
CREATE TABLE IF NOT EXISTS public.cut_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  material_code TEXT NOT NULL REFERENCES public.materials(code) ON DELETE RESTRICT,
  mdf_mode TEXT NOT NULL DEFAULT 'by_part' CHECK (mdf_mode IN ('by_part', 'by_box')),
  sheet_width_mm NUMERIC(8, 2) NOT NULL CHECK (sheet_width_mm > 0),
  sheet_height_mm NUMERIC(8, 2) NOT NULL CHECK (sheet_height_mm > 0),
  margin_mm NUMERIC(6, 2) NOT NULL DEFAULT 0 CHECK (margin_mm >= 0),
  gap_mm NUMERIC(6, 2) NOT NULL DEFAULT 4 CHECK (gap_mm >= 0),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'in_cutting', 'done', 'canceled')),
  sheets_count INTEGER NOT NULL DEFAULT 0,
  total_parts INTEGER NOT NULL DEFAULT 0,
  utilization_pct NUMERIC(5, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ DEFAULT NULL
);

-- 2. Itens de pedido incluídos no lote
CREATE TABLE IF NOT EXISTS public.cut_batch_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL REFERENCES public.cut_batches(id) ON DELETE CASCADE,
  order_item_id UUID NOT NULL REFERENCES public.order_items(id) ON DELETE RESTRICT,
  order_id BIGINT NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  qty INTEGER NOT NULL CHECK (qty >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (batch_id, order_item_id)
);

-- 3. Chapas geradas (posicionamento das peças + arquivo .DXF privado)
CREATE TABLE IF NOT EXISTS public.cut_batch_sheets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL REFERENCES public.cut_batches(id) ON DELETE CASCADE,
  sheet_index INTEGER NOT NULL CHECK (sheet_index >= 1),
  utilization_pct NUMERIC(5, 2) NOT NULL DEFAULT 0,
  parts_count INTEGER NOT NULL DEFAULT 0,
  placements_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  dxf_storage_path TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (batch_id, sheet_index)
);

-- Índices (FKs, listagem e soft delete)
CREATE INDEX IF NOT EXISTS idx_cut_batches_created
  ON public.cut_batches (created_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_cut_batches_material_code
  ON public.cut_batches (material_code);

CREATE INDEX IF NOT EXISTS idx_cut_batches_created_by
  ON public.cut_batches (created_by);

CREATE INDEX IF NOT EXISTS idx_cut_batch_items_batch_id
  ON public.cut_batch_items (batch_id);

CREATE INDEX IF NOT EXISTS idx_cut_batch_items_order_item_id
  ON public.cut_batch_items (order_item_id);

CREATE INDEX IF NOT EXISTS idx_cut_batch_items_order_id
  ON public.cut_batch_items (order_id);

CREATE INDEX IF NOT EXISTS idx_cut_batch_sheets_batch_id
  ON public.cut_batch_sheets (batch_id);

DROP TRIGGER IF EXISTS trg_cut_batches_updated_at ON public.cut_batches;
CREATE TRIGGER trg_cut_batches_updated_at
  BEFORE UPDATE ON public.cut_batches
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- Row Level Security (defesa em profundidade; a API usa service_role + RBAC no servidor)
-- ============================================================================
ALTER TABLE public.cut_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cut_batch_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cut_batch_sheets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS cut_batches_select_view ON public.cut_batches;
CREATE POLICY cut_batches_select_view ON public.cut_batches
  FOR SELECT TO authenticated
  USING (public.has_permission('cut_batches.view'));

DROP POLICY IF EXISTS cut_batches_write_manage ON public.cut_batches;
CREATE POLICY cut_batches_write_manage ON public.cut_batches
  FOR ALL TO authenticated
  USING (public.has_permission('cut_batches.manage'))
  WITH CHECK (public.has_permission('cut_batches.manage'));

DROP POLICY IF EXISTS cut_batch_items_select_view ON public.cut_batch_items;
CREATE POLICY cut_batch_items_select_view ON public.cut_batch_items
  FOR SELECT TO authenticated
  USING (public.has_permission('cut_batches.view'));

DROP POLICY IF EXISTS cut_batch_items_write_manage ON public.cut_batch_items;
CREATE POLICY cut_batch_items_write_manage ON public.cut_batch_items
  FOR ALL TO authenticated
  USING (public.has_permission('cut_batches.manage'))
  WITH CHECK (public.has_permission('cut_batches.manage'));

DROP POLICY IF EXISTS cut_batch_sheets_select_view ON public.cut_batch_sheets;
CREATE POLICY cut_batch_sheets_select_view ON public.cut_batch_sheets
  FOR SELECT TO authenticated
  USING (public.has_permission('cut_batches.view'));

DROP POLICY IF EXISTS cut_batch_sheets_write_manage ON public.cut_batch_sheets;
CREATE POLICY cut_batch_sheets_write_manage ON public.cut_batch_sheets
  FOR ALL TO authenticated
  USING (public.has_permission('cut_batches.manage'))
  WITH CHECK (public.has_permission('cut_batches.manage'));

-- ============================================================================
-- Novas permissões (Default Deny: nenhum papel além de `admin` recebe acesso automático)
-- ============================================================================
INSERT INTO public.permissions (key, module, description)
VALUES
  ('cut_batches.view', 'production', 'Visualizar planos de corte (nesting) e histórico de lotes.'),
  ('cut_batches.manage', 'production', 'Criar lotes de corte otimizados e mover pedidos para Em Corte.')
ON CONFLICT (key) DO NOTHING;
