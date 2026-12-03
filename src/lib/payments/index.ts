import { createMercadoPagoCharge } from './mercadopago-provider';
import { createSimulatorPaymentCharge } from './simulator-provider';
import type { CreateChargeInput, PaymentChargeResult, PaymentProviderName } from './types';

export function getActivePaymentProviderName(): PaymentProviderName {
  const mpToken = process.env.MERCADOPAGO_ACCESS_TOKEN?.trim();
  return mpToken ? 'mercadopago' : 'simulator';
}

/**
 * Cria cobrança no gateway configurado ou no Simulador Local (apenas dev).
 * Bloqueia simulador automaticamente em produção.
 */
export async function createPaymentCharge(input: CreateChargeInput): Promise<PaymentChargeResult> {
  const mpToken = process.env.MERCADOPAGO_ACCESS_TOKEN?.trim();

  if (mpToken) {
    return createMercadoPagoCharge(input, mpToken);
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'Gateway de pagamento não configurado em produção (MERCADOPAGO_ACCESS_TOKEN ausente).',
    );
  }

  return createSimulatorPaymentCharge(input);
}
