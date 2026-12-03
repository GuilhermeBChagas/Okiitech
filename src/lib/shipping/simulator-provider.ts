import type { ShippingQuoteInput, ShippingQuoteOption } from './types';

/**
 * Simulador determinístico local de frete desmontado (flat-pack)
 * baseado na região do CEP de destino, peso real e peso cubado.
 */
export function simulateFlatPackShipping(input: ShippingQuoteInput): ShippingQuoteOption[] {
  const destRegion = Number.parseInt(input.destinationZipCode[0] ?? '0', 10) || 0;
  const originRegion = Number.parseInt(input.originZipCode[0] ?? '0', 10) || 0;
  const regionDelta = Math.abs(destRegion - originRegion);

  const cubicWeightKg =
    (input.packageInfo.widthCm * input.packageInfo.lengthCm * input.packageInfo.heightCm) / 6000;
  const billableWeightKg = Math.max(input.packageInfo.weightKg, cubicWeightKg);

  const pacPrice = Number((16.9 + regionDelta * 2.35 + billableWeightKg * 6.4).toFixed(2));
  const sedexPrice = Number((26.5 + regionDelta * 3.85 + billableWeightKg * 9.8).toFixed(2));
  const jadlogPrice = Number((18.4 + regionDelta * 2.1 + billableWeightKg * 5.9).toFixed(2));

  const pacDays = 4 + regionDelta;
  const sedexDays = Math.max(1, 2 + Math.floor(regionDelta / 2));
  const jadlogDays = 3 + regionDelta;

  return [
    {
      id: 'sim-pac',
      serviceName: 'Correios PAC (Simulado)',
      carrier: 'Correios',
      priceBrl: pacPrice,
      deliveryDays: pacDays,
      provider: 'simulator',
    },
    {
      id: 'sim-jadlog',
      serviceName: 'Jadlog .Package (Simulado)',
      carrier: 'Jadlog',
      priceBrl: jadlogPrice,
      deliveryDays: jadlogDays,
      provider: 'simulator',
    },
    {
      id: 'sim-sedex',
      serviceName: 'Correios SEDEX (Simulado)',
      carrier: 'Correios',
      priceBrl: sedexPrice,
      deliveryDays: sedexDays,
      provider: 'simulator',
    },
  ];
}
