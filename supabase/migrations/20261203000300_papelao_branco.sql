-- Atualiza o material Papelão Micro-ondulado para a cor branca
UPDATE public.materials
SET
  name = 'Papelão Micro-ondulado Branco',
  swatch_hex = '#F4F2EE',
  burn_hex = '#3D2612',
  updated_at = timezone('utc', now())
WHERE code = 'papelao';
