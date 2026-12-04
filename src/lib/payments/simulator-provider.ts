import type { CreateChargeInput, PaymentChargeResult } from './types';

/**
 * Simulador local de cobrança Pix/Cartão para testes sem credenciais externas.
 */
export function createSimulatorPaymentCharge(input: CreateChargeInput): PaymentChargeResult {
  const externalId = `sim_${input.orderId}_${Date.now()}`;
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  const amountFixed = input.totalBrl.toFixed(2);

  const pixCopyPaste =
    input.method === 'pix'
      ? `00020126360014BR.GOV.BCB.PIX0114SIMULADORLOCAL520400005303986540${amountFixed.length}${amountFixed}5802BR5914OKIITECH LASER6009SAO PAULO62150511PEDIDO${input.orderId}6304SIMU`
      : undefined;

  return {
    provider: 'simulator',
    externalId,
    status: 'pending',
    pixCopyPaste,
    expiresAt,
    rawPayload: {
      mode: 'simulator',
      method: input.method,
      orderId: input.orderId,
      totalBrl: input.totalBrl,
      pixCopyPaste: pixCopyPaste ?? null,
      expiresAt,
    },
  };
}
