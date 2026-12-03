import { z } from 'zod';

export type PaymentMethod = 'pix' | 'credit_card';
export type PaymentProviderName = 'simulator' | 'mercadopago';

export interface CreateChargeInput {
  orderId: number;
  totalBrl: number;
  method: PaymentMethod;
  payerEmail: string;
  payerName: string;
  originUrl: string;
}

export interface PaymentChargeResult {
  provider: PaymentProviderName;
  externalId: string;
  status: 'pending' | 'approved';
  pixCopyPaste?: string;
  checkoutUrl?: string;
  expiresAt?: string;
  rawPayload: Record<string, unknown>;
}

export const webhookEventSchema = z.object({
  orderId: z.number().int().positive().optional(),
  externalId: z.string().min(1).optional(),
  status: z.enum(['approved', 'rejected', 'canceled']),
  provider: z.enum(['simulator', 'mercadopago']).optional(),
});

export type WebhookEventPayload = z.infer<typeof webhookEventSchema>;
