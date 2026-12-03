-- ============================================================================
-- CaixaLab — Seed Local (Ambiente de Desenvolvimento Docker)
-- Senha padrão das 3 contas locais: CaixaLab123!
-- ============================================================================

-- 1. Materiais iniciais (§3.2 do PRD)
INSERT INTO public.materials (
  code, name, cad_type, thickness_mm, kerf_mm, crease_mode,
  crease_dash_mm, crease_gap_mm, cost_per_m2, weight_kg_m2,
  laser_speed_mm_s, min_qty, min_unit_price, safe_margin_mm,
  swatch_hex, burn_hex, active
)
VALUES
  ('kraft', 'Papel Kraft 300g', 'fold', 0.40, 0.150, 'continuous', 3.00, 2.00, 9.50, 0.300, 35.00, 10, 2.90, 8.00, '#B98B5A', '#3B200C', true),
  ('papelao', 'Papelão Micro-ondulado Branco', 'fold', 1.50, 0.150, 'continuous', 3.00, 2.00, 14.00, 0.480, 28.00, 10, 3.40, 8.00, '#F9F8F6', '#2C1D11', true),
  ('mdf-3-cru', 'MDF 3mm Cru', 'finger_joint', 3.00, 0.150, 'continuous', 3.00, 2.00, 38.00, 2.300, 14.00, 1, 8.90, 10.00, '#D8B78E', '#331A08', true),
  ('mdf-3-branco', 'MDF 3mm Branco', 'finger_joint', 3.00, 0.150, 'continuous', 3.00, 2.00, 46.00, 2.400, 14.00, 1, 9.90, 10.00, '#F3F0EA', '#3D220D', true),
  ('mdf-6-cru', 'MDF 6mm Cru', 'finger_joint', 6.00, 0.150, 'continuous', 3.00, 2.00, 68.00, 4.600, 9.00, 1, 14.90, 14.00, '#C8A377', '#2C1506', true),
  ('mdf-6-branco', 'MDF 6mm Branco', 'finger_joint', 6.00, 0.150, 'continuous', 3.00, 2.00, 78.00, 4.700, 9.00, 1, 16.90, 14.00, '#EBE7DF', '#3A1E0A', true)
ON CONFLICT (code) DO NOTHING;

-- 2. Configurações padrão da oficina e loja
INSERT INTO public.system_settings (key, value_json, description)
VALUES
  ('paper_sheet_w_mm', '660'::jsonb, 'Largura bruta da folha Kraft/Papelão em mm.'),
  ('paper_sheet_h_mm', '960'::jsonb, 'Altura bruta da folha Kraft/Papelão em mm.'),
  ('paper_margin_mm', '10'::jsonb, 'Margem de segurança por lado na folha em mm.'),
  ('mdf_max_w_mm', '640'::jsonb, 'Largura útil máxima da mesa laser para MDF em mm.'),
  ('mdf_max_h_mm', '940'::jsonb, 'Altura útil máxima da mesa laser para MDF em mm.'),
  ('min_text_height_mm', '3.5'::jsonb, 'Altura mínima legível de texto gravado a laser em mm.'),
  ('laser_cost_per_min', '1.85'::jsonb, 'Custo operacional por minuto de máquina laser em BRL.'),
  ('default_margin_multiplier', '2.45'::jsonb, 'Multiplicador padrão de margem sobre custo unitário.'),
  ('packaging_weight_kg', '0.15'::jsonb, 'Peso adicional da embalagem de envio desmontada em kg.'),
  ('pix_discount_percent', '5'::jsonb, 'Percentual de desconto no pagamento via Pix.'),
  ('ai_daily_limit_per_user', '3'::jsonb, 'Cota diária gratuita de gerações IA por usuário (Fase 5).'),
  ('ai_daily_budget_brl', '20'::jsonb, 'Teto financeiro diário global de IA em BRL (Fase 5).')
ON CONFLICT (key) DO NOTHING;

-- 3. Contas locais de teste (admin, operador bloqueado por Default Deny, cliente)
INSERT INTO auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at,
  confirmation_token,
  email_change,
  email_change_token_new,
  recovery_token
)
VALUES
  (
    '00000000-0000-0000-0000-000000000000',
    '11111111-1111-4111-8111-111111111111',
    'authenticated',
    'authenticated',
    'admin@caixalab.local',
    extensions.crypt('CaixaLab123!', extensions.gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Administrador Oficina"}'::jsonb,
    now(),
    now(),
    '',
    '',
    '',
    ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '22222222-2222-4222-8222-222222222222',
    'authenticated',
    'authenticated',
    'operador@caixalab.local',
    extensions.crypt('CaixaLab123!', extensions.gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Operador Laser"}'::jsonb,
    now(),
    now(),
    '',
    '',
    '',
    ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '33333333-3333-4333-8333-333333333333',
    'authenticated',
    'authenticated',
    'cliente@caixalab.local',
    extensions.crypt('CaixaLab123!', extensions.gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Cliente Demonstração"}'::jsonb,
    now(),
    now(),
    '',
    '',
    '',
    ''
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO auth.identities (
  id,
  user_id,
  provider_id,
  identity_data,
  provider,
  last_sign_in_at,
  created_at,
  updated_at
)
VALUES
  (
    '11111111-1111-4111-8111-111111111111',
    '11111111-1111-4111-8111-111111111111',
    'admin@caixalab.local',
    '{"sub":"11111111-1111-4111-8111-111111111111","email":"admin@caixalab.local"}'::jsonb,
    'email',
    now(),
    now(),
    now()
  ),
  (
    '22222222-2222-4222-8222-222222222222',
    '22222222-2222-4222-8222-222222222222',
    'operador@caixalab.local',
    '{"sub":"22222222-2222-4222-8222-222222222222","email":"operador@caixalab.local"}'::jsonb,
    'email',
    now(),
    now(),
    now()
  ),
  (
    '33333333-3333-4333-8333-333333333333',
    '33333333-3333-4333-8333-333333333333',
    'cliente@caixalab.local',
    '{"sub":"33333333-3333-4333-8333-333333333333","email":"cliente@caixalab.local"}'::jsonb,
    'email',
    now(),
    now(),
    now()
  )
ON CONFLICT (id) DO NOTHING;

-- Garante os papéis corretos em public.profiles (operador sem permissões por Default Deny)
UPDATE public.profiles
SET role = 'admin', full_name = 'Administrador Oficina'
WHERE id = '11111111-1111-4111-8111-111111111111';

UPDATE public.profiles
SET role = 'operator', full_name = 'Operador Laser'
WHERE id = '22222222-2222-4222-8222-222222222222';

UPDATE public.profiles
SET role = 'customer', full_name = 'Cliente Demonstração'
WHERE id = '33333333-3333-4333-8333-333333333333';

-- 4. Pedidos iniciais de demonstração (somente se a tabela estiver vazia)
DO $$
DECLARE
  v_order_1 BIGINT;
  v_order_2 BIGINT;
BEGIN
  IF (SELECT COUNT(*) FROM public.orders) = 0 THEN
    INSERT INTO public.orders (
      user_id, status, subtotal, shipping_cost, discount, total,
      payment_method, shipping_service, tracking_code, terms_accepted_at
    )
    VALUES (
      '33333333-3333-4333-8333-333333333333',
      'paid',
      146.75,
      24.90,
      7.34,
      164.31,
      'pix',
      'Melhor Envio PAC',
      NULL,
      now() - interval '2 hours'
    )
    RETURNING id INTO v_order_1;

    INSERT INTO public.order_items (
      order_id, model_slug, material_code,
      width_mm, depth_mm, height_mm, lid_style,
      qty, unit_price, customization_json
    )
    VALUES (
      v_order_1,
      'tampa-articulada',
      'kraft',
      120,
      90,
      60,
      'flat',
      25,
      5.87,
      '{
        "version": 2,
        "layers": [
          {
            "kind": "text",
            "face": "top",
            "text": "CAFÉ ARTESANAL\nEdição Especial",
            "fontId": "montserrat",
            "style": "fill",
            "sizePercent": 85,
            "posXPercent": 50,
            "posYPercent": 50,
            "rotationDeg": 0
          }
        ]
      }'::jsonb
    );

    INSERT INTO public.orders (
      user_id, status, subtotal, shipping_cost, discount, total,
      payment_method, shipping_service, tracking_code, terms_accepted_at
    )
    VALUES (
      '33333333-3333-4333-8333-333333333333',
      'cutting',
      74.50,
      29.50,
      0,
      104.00,
      'credit_card',
      'Melhor Envio Jadlog',
      NULL,
      now() - interval '1 day'
    )
    RETURNING id INTO v_order_2;

    INSERT INTO public.order_items (
      order_id, model_slug, material_code,
      width_mm, depth_mm, height_mm, lid_style,
      qty, unit_price, customization_json
    )
    VALUES (
      v_order_2,
      'rigida-mdf',
      'mdf-3-branco',
      150,
      110,
      70,
      'flat',
      5,
      14.90,
      '{
        "version": 2,
        "layers": [
          {
            "kind": "text",
            "face": "top",
            "text": "ATELIER AURORA",
            "fontId": "cinzel",
            "style": "line",
            "sizePercent": 78,
            "posXPercent": 50,
            "posYPercent": 46,
            "rotationDeg": 0
          },
          {
            "kind": "text",
            "face": "front",
            "text": "Desde 2020",
            "fontId": "playfair",
            "style": "fill",
            "sizePercent": 65,
            "posXPercent": 50,
            "posYPercent": 50,
            "rotationDeg": 0
          }
        ]
      }'::jsonb
    );
  END IF;
END $$;
