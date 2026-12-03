-- Ajusta a fidelidade visual do Papelão Micro-ondulado Branco conforme produto físico real
UPDATE public.materials
SET
  swatch_hex = '#F9F8F6',
  burn_hex = '#2C1D11',
  updated_at = timezone('utc', now())
WHERE code = 'papelao';
