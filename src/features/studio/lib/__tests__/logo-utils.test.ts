import { describe, expect, it } from 'vitest';
import { formatFriendlyLogoName } from '../logo-utils';

describe('formatFriendlyLogoName', () => {
  it('substitui nomes genéricos de WhatsApp e câmera por Arte N', () => {
    expect(formatFriendlyLogoName('WhatsApp Image 2026-12-03 at 20.58.48.jpeg', 1)).toBe('Arte 1');
    expect(formatFriendlyLogoName('IMG_20261203_123456.jpg', 2)).toBe('Arte 2');
    expect(formatFriendlyLogoName('Screenshot_2026.png', 3)).toBe('Arte 3');
  });

  it('limpa extensão, hífens e limita nomes descritivos', () => {
    expect(formatFriendlyLogoName('logo-cafe-artesanal.svg', 1)).toBe('Logo cafe artesanal');
    expect(formatFriendlyLogoName('brasao_da_empresa_muito_longo_demais.png', 1)).toBe(
      'Brasao da empresa mui…',
    );
  });
});
