import type { ShippingQuoteInput, ShippingQuoteOption } from './types';

interface MelhorEnvioResponseItem {
  id?: number;
  name?: string;
  price?: string;
  delivery_time?: number;
  error?: string;
  company?: { name?: string };
}

/**
 * Adapter HTTP real para cotação no Melhor Envio (Sandbox ou Produção).
 */
export async function quoteMelhorEnvioShipping(
  input: ShippingQuoteInput,
  token: string,
  isSandbox: boolean,
): Promise<ShippingQuoteOption[]> {
  const baseUrl = isSandbox ? 'https://sandbox.melhorenvio.com.br' : 'https://melhorenvio.com.br';

  const res = await fetch(`${baseUrl}/api/v2/me/shipment/calculate`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      'User-Agent': 'CaixaLab/1.0 (contato@caixalab.com.br)',
    },
    body: JSON.stringify({
      from: { postal_code: input.originZipCode },
      to: { postal_code: input.destinationZipCode },
      package: {
        height: input.packageInfo.heightCm,
        width: input.packageInfo.widthCm,
        length: input.packageInfo.lengthCm,
        weight: input.packageInfo.weightKg,
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`Melhor Envio retornou HTTP ${res.status}.`);
  }

  const rawList = (await res.json()) as MelhorEnvioResponseItem[];
  if (!Array.isArray(rawList)) {
    throw new Error('Resposta inesperada do Melhor Envio.');
  }

  return rawList
    .filter((item) => !item.error && item.id && item.name && item.price)
    .map((item) => ({
      id: `me-${item.id}`,
      serviceName: item.name!,
      carrier: item.company?.name ?? 'Transportadora',
      priceBrl: Number(Number(item.price).toFixed(2)),
      deliveryDays: Number(item.delivery_time ?? 5),
      provider: 'melhor-envio' as const,
    }))
    .filter((opt) => Number.isFinite(opt.priceBrl) && opt.priceBrl > 0);
}
