import { quoteMelhorEnvioShipping } from './melhor-envio-provider';
import { simulateFlatPackShipping } from './simulator-provider';
import type { FlatPackDimensions, ShippingQuoteOption } from './types';

export function getOriginZipCode(): string {
  const raw = process.env.SHIPPING_ORIGIN_CEP?.replace(/\D/g, '') ?? '';
  return raw.length === 8 ? raw : '01310100';
}

/**
 * Cota frete desmontado usando Melhor Envio quando configurado, ou Simulador Local em dev.
 */
export async function quoteShippingOptions(params: {
  destinationZipCode: string;
  packageInfo: FlatPackDimensions;
}): Promise<{
  provider: 'simulator' | 'melhor-envio';
  options: ShippingQuoteOption[];
}> {
  const originZipCode = getOriginZipCode();
  const token = process.env.MELHOR_ENVIO_TOKEN?.trim();
  const isSandbox = process.env.MELHOR_ENVIO_SANDBOX !== 'false';

  if (token) {
    try {
      const options = await quoteMelhorEnvioShipping(
        {
          originZipCode,
          destinationZipCode: params.destinationZipCode,
          packageInfo: params.packageInfo,
        },
        token,
        isSandbox,
      );
      if (options.length > 0) {
        return { provider: 'melhor-envio', options };
      }
    } catch {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('Não foi possível cotar o frete no Melhor Envio no momento.');
      }
    }
  }

  return {
    provider: 'simulator',
    options: simulateFlatPackShipping({
      originZipCode,
      destinationZipCode: params.destinationZipCode,
      packageInfo: params.packageInfo,
    }),
  };
}
