import { describe, expect, it } from 'vitest';
import { checkoutRequestSchema } from '../types';

const validPayload = {
  items: [
    {
      modelSlug: 'tampa-articulada' as const,
      materialCode: 'kraft',
      widthCm: 12,
      depthCm: 9,
      heightCm: 6,
      lidStyle: 'flat' as const,
      qty: 25,
      customization: {
        version: 2 as const,
        layers: [
          {
            kind: 'text' as const,
            face: 'top' as const,
            text: 'CAFÉ ESPECIAL',
            fontId: 'montserrat',
            style: 'fill' as const,
            sizePercent: 85,
            posXPercent: 50,
            posYPercent: 50,
            rotationDeg: 0,
          },
        ],
      },
    },
  ],
  shippingAddress: {
    recipientName: 'Maria Oliveira',
    zipCode: '01310-100',
    street: 'Av. Paulista',
    number: '1000',
    complement: 'Sala 10',
    neighborhood: 'Bela Vista',
    city: 'São Paulo',
    state: 'SP',
  },
  shippingOptionId: 'sim-pac',
  paymentMethod: 'pix' as const,
  termsAccepted: true as const,
};

describe('Checkout Zod Contracts (Fase 4)', () => {
  it('aceita payload completo com termo legal marcado', () => {
    const parsed = checkoutRequestSchema.safeParse(validPayload);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.shippingAddress.zipCode).toBe('01310100');
    }
  });

  it('bloqueia checkout quando checkbox legal obrigatório está desmarcado', () => {
    const parsed = checkoutRequestSchema.safeParse({
      ...validPayload,
      termsAccepted: false,
    });
    expect(parsed.success).toBe(false);
  });

  it('rejeita CEP inválido', () => {
    const parsed = checkoutRequestSchema.safeParse({
      ...validPayload,
      shippingAddress: {
        ...validPayload.shippingAddress,
        zipCode: '123',
      },
    });
    expect(parsed.success).toBe(false);
  });
});
