import type { CreateChargeInput, PaymentChargeResult } from './types';

interface MercadoPagoPixResponse {
  id?: number | string;
  status?: string;
  date_of_expiration?: string;
  point_of_interaction?: {
    transaction_data?: {
      qr_code?: string;
    };
  };
}

interface MercadoPagoPreferenceResponse {
  id?: string;
  init_point?: string;
  sandbox_init_point?: string;
}

/**
 * Adapter REST oficial do Mercado Pago (Pix direto ou Checkout Pro para cartão).
 */
export async function createMercadoPagoCharge(
  input: CreateChargeInput,
  accessToken: string,
): Promise<PaymentChargeResult> {
  if (input.method === 'pix') {
    const res = await fetch('https://api.mercadopago.com/v1/payments', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
        'X-Idempotency-Key': `caixalab-order-${input.orderId}-pix`,
      },
      body: JSON.stringify({
        transaction_amount: Number(input.totalBrl.toFixed(2)),
        description: `Okiitech Pedido #${input.orderId}`,
        payment_method_id: 'pix',
        external_reference: String(input.orderId),
        notification_url: `${input.originUrl}/api/webhooks/payments`,
        payer: {
          email: input.payerEmail,
          first_name: input.payerName,
        },
      }),
    });

    if (!res.ok) {
      throw new Error(`Mercado Pago Pix retornou HTTP ${res.status}.`);
    }

    const data = (await res.json()) as MercadoPagoPixResponse;
    const pixCopyPaste = data.point_of_interaction?.transaction_data?.qr_code;

    return {
      provider: 'mercadopago',
      externalId: String(data.id ?? `mp_${input.orderId}`),
      status: data.status === 'approved' ? 'approved' : 'pending',
      pixCopyPaste,
      expiresAt: data.date_of_expiration,
      rawPayload: {
        mode: 'mercadopago',
        method: 'pix',
        mpId: data.id ?? null,
        pixCopyPaste: pixCopyPaste ?? null,
      },
    };
  }

  const prefRes = await fetch('https://api.mercadopago.com/checkout/preferences', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      items: [
        {
          id: `order-${input.orderId}`,
          title: `Okiitech Pedido #${input.orderId}`,
          quantity: 1,
          currency_id: 'BRL',
          unit_price: Number(input.totalBrl.toFixed(2)),
        },
      ],
      external_reference: String(input.orderId),
      notification_url: `${input.originUrl}/api/webhooks/payments`,
      back_urls: {
        success: `${input.originUrl}/checkout/pedido/${input.orderId}`,
        pending: `${input.originUrl}/checkout/pedido/${input.orderId}`,
        failure: `${input.originUrl}/checkout/pedido/${input.orderId}`,
      },
      auto_return: 'approved',
    }),
  });

  if (!prefRes.ok) {
    throw new Error(`Mercado Pago Checkout retornou HTTP ${prefRes.status}.`);
  }

  const pref = (await prefRes.json()) as MercadoPagoPreferenceResponse;
  const checkoutUrl = pref.init_point ?? pref.sandbox_init_point;

  return {
    provider: 'mercadopago',
    externalId: String(pref.id ?? `mp_pref_${input.orderId}`),
    status: 'pending',
    checkoutUrl,
    rawPayload: {
      mode: 'mercadopago',
      method: 'credit_card',
      preferenceId: pref.id ?? null,
      checkoutUrl: checkoutUrl ?? null,
    },
  };
}
