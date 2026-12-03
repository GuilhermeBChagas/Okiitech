-- ============================================================================
-- CaixaLab — Fase 4: Checkout, Frete Desmontado, Pagamentos & Webhook DXF
-- ============================================================================

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS shipping_address_json JSONB DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS payment_provider TEXT NOT NULL DEFAULT 'simulator',
  ADD COLUMN IF NOT EXISTS payment_payload_json JSONB DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS paid_at TIMESTAMPTZ DEFAULT NULL;

ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS dxf_error TEXT DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_orders_payment_external_id
  ON public.orders (payment_external_id)
  WHERE payment_external_id IS NOT NULL;
