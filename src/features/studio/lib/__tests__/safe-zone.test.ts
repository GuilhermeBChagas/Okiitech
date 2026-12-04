import { describe, expect, it } from 'vitest';
import type { StudioLogoLayer, StudioTextLayer } from '../../types';
import { clampPositionToSafeZone, getQuickAlignPosition, getSafeZoneBoundsPct } from '../safe-zone';

const sampleTextLayer: StudioTextLayer = {
  kind: 'text',
  id: 'txt-1',
  face: 'top',
  text: 'CAFÉ ARTESANAL',
  fontId: 'montserrat',
  style: 'fill',
  sizePercent: 75,
  posXPercent: 50,
  posYPercent: 50,
  rotationDeg: 0,
};

const sampleLogoLayer: StudioLogoLayer = {
  kind: 'logo',
  id: 'logo-1',
  face: 'top',
  fileName: 'coffee.svg',
  sourceType: 'svg',
  paths: [
    [
      [-0.5, -0.5],
      [0.5, -0.5],
      [0.5, 0.5],
      [-0.5, 0.5],
    ],
  ],
  aspect: 1,
  segCount: 4,
  isHighComplexity: false,
  style: 'line',
  mode: 'smart',
  sizePercent: 35,
  posXPercent: 50,
  posYPercent: 50,
  rotationDeg: 0,
  threshold: 160,
  smoothEps: 1.2,
  invert: false,
};

describe('Safe Zone positioning helpers', () => {
  it('calcula limites percentuais corretos para margem segura em mm', () => {
    const bounds = getSafeZoneBoundsPct(120, 90, 8);
    expect(bounds.minX).toBeCloseTo(6.67, 1);
    expect(bounds.maxX).toBeCloseTo(93.33, 1);
    expect(bounds.minY).toBeCloseTo(8.89, 1);
    expect(bounds.maxY).toBeCloseTo(91.11, 1);
  });

  it('impede que logo ou texto saiam da área segura ao arrastar para 0% ou 100%', () => {
    const clampedTopLeft = clampPositionToSafeZone(sampleLogoLayer, 0, 0, 120, 90, 8);
    expect(clampedTopLeft.posXPercent).toBeGreaterThan(15);
    expect(clampedTopLeft.posYPercent).toBeGreaterThan(20);

    const clampedBottomRight = clampPositionToSafeZone(sampleTextLayer, 100, 100, 120, 90, 8);
    expect(clampedBottomRight.posXPercent).toBeLessThan(85);
    expect(clampedBottomRight.posYPercent).toBeLessThan(90);
  });

  it('alinha rapidamente ao topo, centro, centerX e centerY dentro da área segura', () => {
    const topPos = getQuickAlignPosition('top', sampleLogoLayer, 120, 90, 8);
    const centerPos = getQuickAlignPosition('center', sampleLogoLayer, 120, 90, 8);
    const movedLogo: StudioLogoLayer = { ...sampleLogoLayer, posXPercent: 28, posYPercent: 72 };
    const cxPos = getQuickAlignPosition('centerX', movedLogo, 120, 90, 8);
    const cyPos = getQuickAlignPosition('centerY', movedLogo, 120, 90, 8);

    expect(topPos.posYPercent).toBeLessThan(50);
    expect(centerPos).toEqual({ posXPercent: 50, posYPercent: 50 });
    expect(cxPos).toEqual({ posXPercent: 50, posYPercent: 72 });
    expect(cyPos).toEqual({ posXPercent: 28, posYPercent: 50 });
  });
});
