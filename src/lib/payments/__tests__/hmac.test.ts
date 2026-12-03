import { describe, expect, it } from 'vitest';
import { signWebhookPayload, verifyWebhookSignature } from '../hmac';

describe('Payment Webhook HMAC-SHA256', () => {
  it('valida assinatura legítima e rejeita payload ou assinatura adulterada', () => {
    const secret = 'segredo-teste-caixalab-2026';
    const body = JSON.stringify({ orderId: 42, status: 'approved' });
    const signature = signWebhookPayload(body, secret);

    expect(verifyWebhookSignature(body, signature, secret)).toBe(true);
    expect(verifyWebhookSignature(`${body} `, signature, secret)).toBe(false);
    expect(verifyWebhookSignature(body, 'assinatura-falsa', secret)).toBe(false);
    expect(verifyWebhookSignature(body, signature, 'outro-segredo')).toBe(false);
    expect(verifyWebhookSignature(body, null, secret)).toBe(false);
  });
});
