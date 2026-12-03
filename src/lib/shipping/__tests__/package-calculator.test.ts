import { describe, expect, it } from 'vitest';
import { calculateFlatPackPackage } from '../package-calculator';
import { simulateFlatPackShipping } from '../simulator-provider';

describe('Flat-Pack Package Calculator & Shipping Simulator', () => {
  it('calcula dimensões e peso mínimo do pacote desmontado', () => {
    const pkg = calculateFlatPackPackage([
      {
        boundingBoxWidthMm: 220,
        boundingBoxHeightMm: 340,
        thicknessMm: 1.5,
        qty: 20,
        weightKg: 1.15,
      },
    ]);

    expect(pkg.widthCm).toBe(24);
    expect(pkg.lengthCm).toBe(36);
    expect(pkg.heightCm).toBe(4);
    expect(pkg.weightKg).toBe(1.15);
  });

  it('retorna 3 opções determinísticas proporcionais ao CEP de destino', () => {
    const pkg = calculateFlatPackPackage([
      {
        boundingBoxWidthMm: 250,
        boundingBoxHeightMm: 350,
        thicknessMm: 3,
        qty: 10,
        weightKg: 2.2,
      },
    ]);

    const spQuotes = simulateFlatPackShipping({
      originZipCode: '01310100',
      destinationZipCode: '04538132',
      packageInfo: pkg,
    });
    const neQuotes = simulateFlatPackShipping({
      originZipCode: '01310100',
      destinationZipCode: '40020000',
      packageInfo: pkg,
    });

    expect(spQuotes).toHaveLength(3);
    expect(neQuotes[0]!.priceBrl).toBeGreaterThan(spQuotes[0]!.priceBrl);
    expect(neQuotes[0]!.deliveryDays).toBeGreaterThan(spQuotes[0]!.deliveryDays);
  });
});
