-- ============================================================================
-- CaixaLab — Fase 3: Schema Principal, RBAC Dinâmico Default Deny, RLS e Storage
-- ============================================================================

-- 1. Tabelas de RBAC Dinâmico
CREATE TABLE IF NOT EXISTS public.roles (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  is_system BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.permissions (
  key TEXT PRIMARY KEY,
  module TEXT NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  role_code TEXT NOT NULL REFERENCES public.roles(code) ON DELETE CASCADE,
  permission_key TEXT NOT NULL REFERENCES public.permissions(key) ON DELETE CASCADE,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  granted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  PRIMARY KEY (role_code, permission_key)
);

-- 2. Perfis de Usuários
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer' REFERENCES public.roles(code),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Catálogo e Calibração de Materiais
CREATE TABLE IF NOT EXISTS public.materials (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  cad_type TEXT NOT NULL CHECK (cad_type IN ('fold', 'finger_joint')),
  thickness_mm NUMERIC(6, 2) NOT NULL,
  kerf_mm NUMERIC(5, 3) NOT NULL DEFAULT 0.150,
  crease_mode TEXT NOT NULL DEFAULT 'continuous' CHECK (crease_mode IN ('continuous', 'dashed')),
  crease_dash_mm NUMERIC(5, 2) NOT NULL DEFAULT 3.00,
  crease_gap_mm NUMERIC(5, 2) NOT NULL DEFAULT 2.00,
  cost_per_m2 NUMERIC(10, 2) NOT NULL,
  weight_kg_m2 NUMERIC(8, 3) NOT NULL,
  laser_speed_mm_s NUMERIC(8, 2) NOT NULL,
  min_qty INTEGER NOT NULL DEFAULT 10,
  min_unit_price NUMERIC(10, 2) NOT NULL,
  safe_margin_mm NUMERIC(6, 2) NOT NULL DEFAULT 8.00,
  swatch_hex TEXT NOT NULL DEFAULT '#B98B5A',
  burn_hex TEXT NOT NULL DEFAULT '#3B200C',
  active BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Pedidos e Itens
CREATE TABLE IF NOT EXISTS public.orders (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'cutting', 'shipped', 'canceled')),
  subtotal NUMERIC(10, 2) NOT NULL DEFAULT 0,
  shipping_cost NUMERIC(10, 2) NOT NULL DEFAULT 0,
  discount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  total NUMERIC(10, 2) NOT NULL DEFAULT 0,
  payment_method TEXT,
  payment_external_id TEXT,
  shipping_service TEXT,
  tracking_code TEXT,
  terms_accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ DEFAULT NULL
);

CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id BIGINT NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  model_slug TEXT NOT NULL CHECK (model_slug IN ('tampa-articulada', 'presente-cubo', 'rigida-mdf')),
  material_code TEXT NOT NULL REFERENCES public.materials(code) ON DELETE RESTRICT,
  width_mm INTEGER NOT NULL CHECK (width_mm >= 30 AND width_mm <= 900),
  depth_mm INTEGER NOT NULL CHECK (depth_mm >= 30 AND depth_mm <= 900),
  height_mm INTEGER NOT NULL CHECK (height_mm >= 20 AND height_mm <= 600),
  lid_style TEXT NOT NULL DEFAULT 'flat' CHECK (lid_style IN ('flat', 'inset')),
  qty INTEGER NOT NULL CHECK (qty >= 1),
  unit_price NUMERIC(10, 2) NOT NULL,
  customization_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  preview_image_url TEXT,
  dxf_storage_path TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Configurações Globais da Máquina/Loja e Camada de IA (Fase 5)
CREATE TABLE IF NOT EXISTS public.system_settings (
  key TEXT PRIMARY KEY,
  value_json JSONB NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS public.ai_usage_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  action TEXT NOT NULL CHECK (action IN ('studio_mockup', 'clean_logo')),
  estimated_cost_brl NUMERIC(10, 4) NOT NULL DEFAULT 0,
  ip_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ai_cache (
  param_hash TEXT PRIMARY KEY,
  action TEXT NOT NULL CHECK (action IN ('studio_mockup', 'clean_logo')),
  result_url TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- Índices Estratégicos e Parciais
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_profiles_role
  ON public.profiles (role);

CREATE INDEX IF NOT EXISTS idx_role_permissions_permission_key
  ON public.role_permissions (permission_key);

CREATE INDEX IF NOT EXISTS idx_orders_user_created
  ON public.orders (user_id, created_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_orders_status_created
  ON public.orders (status, created_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_order_items_order_id
  ON public.order_items (order_id);

CREATE INDEX IF NOT EXISTS idx_order_items_material_code
  ON public.order_items (material_code);

CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_user_created
  ON public.ai_usage_logs (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_cache_created_at
  ON public.ai_cache (created_at);

-- ============================================================================
-- Funções e Triggers (SECURITY DEFINER com search_path fixo)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_materials_updated_at ON public.materials;
CREATE TRIGGER trg_materials_updated_at
  BEFORE UPDATE ON public.materials
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_orders_updated_at ON public.orders;
CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_system_settings_updated_at ON public.system_settings;
CREATE TRIGGER trg_system_settings_updated_at
  BEFORE UPDATE ON public.system_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Cria perfil automaticamente ao cadastrar usuário no Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    COALESCE(NEW.email, ''),
    'customer'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Checagem RBAC Default Deny: apenas `admin` tem bypass implícito
CREATE OR REPLACE FUNCTION public.has_permission(p_key TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID;
  v_role TEXT;
BEGIN
  v_uid := (select auth.uid());
  IF v_uid IS NULL THEN
    RETURN false;
  END IF;

  SELECT p.role INTO v_role
  FROM public.profiles p
  WHERE p.id = v_uid;

  IF v_role IS NULL THEN
    RETURN false;
  END IF;

  IF v_role = 'admin' THEN
    RETURN true;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.role_permissions rp
    WHERE rp.role_code = v_role
      AND rp.permission_key = p_key
  );
END;
$$;

-- Impede auto-escalação de privilégio via alteração direta de `profiles.role`
-- Usa SECURITY INVOKER para preservar `current_user` ('authenticated' vs 'service_role'/'postgres').
CREATE OR REPLACE FUNCTION public.protect_profile_role_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF current_user NOT IN ('postgres', 'supabase_admin', 'service_role')
       AND NOT public.has_permission('rbac.manage') THEN
      RAISE EXCEPTION 'Alteração de papel não autorizada.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_role_change ON public.profiles;
CREATE TRIGGER trg_protect_profile_role_change
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_role_change();

-- Retorna contexto do ator autenticado em 1 única chamada (sem N+1)
CREATE OR REPLACE FUNCTION public.get_my_actor()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID;
  v_result JSONB;
BEGIN
  v_uid := (select auth.uid());
  IF v_uid IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT jsonb_build_object(
    'id', p.id,
    'email', p.email,
    'fullName', p.full_name,
    'role', p.role,
    'permissions', COALESCE(
      array_agg(rp.permission_key) FILTER (WHERE rp.permission_key IS NOT NULL),
      ARRAY[]::TEXT[]
    )
  )
  INTO v_result
  FROM public.profiles p
  LEFT JOIN public.role_permissions rp ON rp.role_code = p.role
  WHERE p.id = v_uid
  GROUP BY p.id, p.email, p.full_name, p.role;

  RETURN v_result;
END;
$$;

-- Retorna somente configurações públicas da loja/folha (sem expor chaves de IA)
CREATE OR REPLACE FUNCTION public.get_public_shop_config()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(
    jsonb_object_agg(s.key, s.value_json),
    '{}'::jsonb
  )
  FROM public.system_settings s
  WHERE s.key IN (
    'paper_sheet_w_mm',
    'paper_sheet_h_mm',
    'paper_margin_mm',
    'mdf_max_w_mm',
    'mdf_max_h_mm',
    'min_text_height_mm',
    'laser_cost_per_min',
    'default_margin_multiplier',
    'packaging_weight_kg',
    'pix_discount_percent'
  );
$$;

GRANT EXECUTE ON FUNCTION public.has_permission(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_actor() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_shop_config() TO anon, authenticated;

-- ============================================================================
-- Row Level Security (RLS) em Todas as Tabelas
-- ============================================================================
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_usage_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_cache ENABLE ROW LEVEL SECURITY;

-- roles
DROP POLICY IF EXISTS roles_select_admin ON public.roles;
CREATE POLICY roles_select_admin ON public.roles
  FOR SELECT TO authenticated
  USING (public.has_permission('admin.access'));

DROP POLICY IF EXISTS roles_write_rbac ON public.roles;
CREATE POLICY roles_write_rbac ON public.roles
  FOR ALL TO authenticated
  USING (public.has_permission('rbac.manage'))
  WITH CHECK (public.has_permission('rbac.manage'));

-- permissions
DROP POLICY IF EXISTS permissions_select_admin ON public.permissions;
CREATE POLICY permissions_select_admin ON public.permissions
  FOR SELECT TO authenticated
  USING (public.has_permission('admin.access'));

DROP POLICY IF EXISTS permissions_write_rbac ON public.permissions;
CREATE POLICY permissions_write_rbac ON public.permissions
  FOR ALL TO authenticated
  USING (public.has_permission('rbac.manage'))
  WITH CHECK (public.has_permission('rbac.manage'));

-- role_permissions
DROP POLICY IF EXISTS role_permissions_select_admin ON public.role_permissions;
CREATE POLICY role_permissions_select_admin ON public.role_permissions
  FOR SELECT TO authenticated
  USING (public.has_permission('admin.access'));

DROP POLICY IF EXISTS role_permissions_write_rbac ON public.role_permissions;
CREATE POLICY role_permissions_write_rbac ON public.role_permissions
  FOR ALL TO authenticated
  USING (public.has_permission('rbac.manage'))
  WITH CHECK (public.has_permission('rbac.manage'));

-- profiles
DROP POLICY IF EXISTS profiles_select_self_or_admin ON public.profiles;
CREATE POLICY profiles_select_self_or_admin ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = (select auth.uid())
    OR public.has_permission('rbac.manage')
    OR public.has_permission('orders.view')
  );

DROP POLICY IF EXISTS profiles_update_self_or_rbac ON public.profiles;
CREATE POLICY profiles_update_self_or_rbac ON public.profiles
  FOR UPDATE TO authenticated
  USING (
    id = (select auth.uid())
    OR public.has_permission('rbac.manage')
  )
  WITH CHECK (
    id = (select auth.uid())
    OR public.has_permission('rbac.manage')
  );

-- materials
DROP POLICY IF EXISTS materials_select_public_or_admin ON public.materials;
CREATE POLICY materials_select_public_or_admin ON public.materials
  FOR SELECT TO anon, authenticated
  USING (
    active = true
    OR public.has_permission('materials.calibrate')
    OR public.has_permission('admin.access')
  );

DROP POLICY IF EXISTS materials_write_calibrate ON public.materials;
CREATE POLICY materials_write_calibrate ON public.materials
  FOR ALL TO authenticated
  USING (public.has_permission('materials.calibrate'))
  WITH CHECK (public.has_permission('materials.calibrate'));

-- system_settings
DROP POLICY IF EXISTS system_settings_select_admin ON public.system_settings;
CREATE POLICY system_settings_select_admin ON public.system_settings
  FOR SELECT TO authenticated
  USING (public.has_permission('admin.access'));

DROP POLICY IF EXISTS system_settings_write_manage ON public.system_settings;
CREATE POLICY system_settings_write_manage ON public.system_settings
  FOR ALL TO authenticated
  USING (public.has_permission('settings.manage'))
  WITH CHECK (public.has_permission('settings.manage'));

-- orders
DROP POLICY IF EXISTS orders_select_owner_or_queue ON public.orders;
CREATE POLICY orders_select_owner_or_queue ON public.orders
  FOR SELECT TO authenticated
  USING (
    deleted_at IS NULL
    AND (
      user_id = (select auth.uid())
      OR public.has_permission('orders.view')
    )
  );

DROP POLICY IF EXISTS orders_insert_admin ON public.orders;
CREATE POLICY orders_insert_admin ON public.orders
  FOR INSERT TO authenticated
  WITH CHECK (public.has_permission('orders.update_status'));

DROP POLICY IF EXISTS orders_update_queue ON public.orders;
CREATE POLICY orders_update_queue ON public.orders
  FOR UPDATE TO authenticated
  USING (public.has_permission('orders.update_status'))
  WITH CHECK (public.has_permission('orders.update_status'));

-- order_items
DROP POLICY IF EXISTS order_items_select_owner_or_queue ON public.order_items;
CREATE POLICY order_items_select_owner_or_queue ON public.order_items
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.orders o
      WHERE o.id = order_id
        AND o.deleted_at IS NULL
        AND (
          o.user_id = (select auth.uid())
          OR public.has_permission('orders.view')
        )
    )
  );

DROP POLICY IF EXISTS order_items_write_queue ON public.order_items;
CREATE POLICY order_items_write_queue ON public.order_items
  FOR ALL TO authenticated
  USING (
    public.has_permission('orders.update_status')
    OR public.has_permission('dxf.generate')
  )
  WITH CHECK (
    public.has_permission('orders.update_status')
    OR public.has_permission('dxf.generate')
  );

-- ai_usage_logs
DROP POLICY IF EXISTS ai_usage_logs_select_owner_or_admin ON public.ai_usage_logs;
CREATE POLICY ai_usage_logs_select_owner_or_admin ON public.ai_usage_logs
  FOR SELECT TO authenticated
  USING (
    user_id = (select auth.uid())
    OR public.has_permission('admin.access')
  );

-- ============================================================================
-- Storage Privado para Arquivos .DXF (nunca público)
-- ============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('dxf-files', 'dxf-files', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS dxf_files_select_authorized ON storage.objects;
CREATE POLICY dxf_files_select_authorized ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'dxf-files'
    AND (
      public.has_permission('dxf.download')
      OR public.has_permission('dxf.generate')
    )
  );

DROP POLICY IF EXISTS dxf_files_insert_authorized ON storage.objects;
CREATE POLICY dxf_files_insert_authorized ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'dxf-files'
    AND (
      public.has_permission('dxf.generate')
      OR public.has_permission('dxf.download')
    )
  );

DROP POLICY IF EXISTS dxf_files_update_authorized ON storage.objects;
CREATE POLICY dxf_files_update_authorized ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'dxf-files'
    AND (
      public.has_permission('dxf.generate')
      OR public.has_permission('dxf.download')
    )
  )
  WITH CHECK (
    bucket_id = 'dxf-files'
    AND (
      public.has_permission('dxf.generate')
      OR public.has_permission('dxf.download')
    )
  );

DROP POLICY IF EXISTS dxf_files_delete_authorized ON storage.objects;
CREATE POLICY dxf_files_delete_authorized ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'dxf-files'
    AND public.has_permission('dxf.generate')
  );

-- ============================================================================
-- Catálogo Estrutural de Papéis e Permissões (Default Deny: role_permissions vazia)
-- ============================================================================
INSERT INTO public.roles (code, name, description, is_system)
VALUES
  ('admin', 'Administrador', 'Acesso total ao sistema e painel administrativo.', true),
  ('operator', 'Operador de Oficina', 'Papel operacional sem permissões até liberação no painel RBAC.', true),
  ('customer', 'Cliente', 'Acesso à loja pública e acompanhamento dos próprios pedidos.', true)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.permissions (key, module, description)
VALUES
  ('admin.access', 'admin', 'Entrar no shell do painel administrativo (/admin).'),
  ('orders.view', 'orders', 'Visualizar fila de pedidos da oficina.'),
  ('orders.update_status', 'orders', 'Atualizar status de produção e código de rastreio.'),
  ('dxf.generate', 'dxf', 'Gerar e exportar arquivos .DXF R12 via API privada ou Estúdio.'),
  ('dxf.download', 'dxf', 'Baixar arquivos .DXF R12 dos pedidos com URL assinada (60s).'),
  ('cad.lab', 'cad', 'Acessar a bancada técnica de validação CAD (/admin/cad-lab).'),
  ('materials.calibrate', 'materials', 'Editar espessura, kerf, vinco, custos e status dos materiais.'),
  ('settings.manage', 'settings', 'Alterar limites de folha/mesa, custos laser e teto de IA.'),
  ('rbac.manage', 'rbac', 'Gerenciar papéis, matriz de permissões e acessos de usuários.')
ON CONFLICT (key) DO NOTHING;
