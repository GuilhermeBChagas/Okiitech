import { NextResponse } from 'next/server';
import { processPaymentWebhookEvent } from '@/features/checkout/services/payment-webhook-service';
import { getWebhookSecret, verifyWebhookSignature } from '@/lib/payments/hmac';
import { webhookEventSchema } from '@/lib/payments/types';

/**
 * Webhook seguro e idempotente de confirmação de pagamento.
 * Exige assinatura HMAC-SHA256 válida no header `x-webhook-signature`.
 */
export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get('x-webhook-signature');
    const secret = getWebhookSecret();

    if (!verifyWebhookSignature(rawBody, signature, secret)) {
      return NextResponse.json({ error: 'Assinatura de webhook inválida.' }, { status: 401 });
    }

    const parsedJson = JSON.parse(rawBody) as unknown;
    const parsedEvent = webhookEventSchema.safeParse(parsedJson);
    if (!parsedEvent.success) {
      return NextResponse.json({ error: 'Payload de webhook inválido.' }, { status: 400 });
    }

    const result = await processPaymentWebhookEvent(parsedEvent.data);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao processar webhook.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
