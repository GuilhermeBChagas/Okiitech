import crypto from 'node:crypto';

const DEV_FALLBACK_WEBHOOK_SECRET = 'caixalab-dev-webhook-hmac-local';

/**
 * Obtém o segredo HMAC-SHA256 de webhook (server-only).
 * Em produção exige variável `PAYMENT_WEBHOOK_SECRET` configurada.
 */
export function getWebhookSecret(): string {
  const secret = process.env.PAYMENT_WEBHOOK_SECRET?.trim();
  if (secret && secret.length >= 12) {
    return secret;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('PAYMENT_WEBHOOK_SECRET não configurada em produção.');
  }
  return DEV_FALLBACK_WEBHOOK_SECRET;
}

/**
 * Gera assinatura HMAC-SHA256 hexadecimal do corpo bruto do webhook.
 */
export function signWebhookPayload(rawBody: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex');
}

/**
 * Valida assinatura HMAC-SHA256 em tempo constante (`crypto.timingSafeEqual`).
 */
export function verifyWebhookSignature(
  rawBody: string,
  providedSignature: string | null | undefined,
  secret: string,
): boolean {
  if (!providedSignature) return false;
  const expected = signWebhookPayload(rawBody, secret);
  const a = Buffer.from(providedSignature.trim(), 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
