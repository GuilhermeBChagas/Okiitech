import { describe, expect, it } from 'vitest';
import { convertTextToPolylines } from '../text-to-polyline';
import type { FaceRegion } from '../types';

const sampleFace: FaceRegion = {
  face: 'top',
  cx: 60,
  cy: 45,
  fw: 120,
  fh: 90,
  rotFaceRad: 0,
  safeMarginMm: 8,
};

describe('opentype.js text-to-polyline', () => {
  it('converte texto multi-linha acentuado PT-BR em polilinhas fechadas', () => {
    const res = convertTextToPolylines(
      {
        text: 'CAFÉ ARTESANAL\nEdição Especial',
        fontId: 'montserrat',
        face: 'top',
        sizePercent: 90,
        posXPercent: 50,
        posYPercent: 50,
        rotationDeg: 0,
      },
      sampleFace,
      3.5,
    );

    expect(res.polylines.length).toBeGreaterThan(20);
    expect(res.polylines.every((p) => p.closed)).toBe(true);
    expect(res.measuredHeightMm).toBeGreaterThan(3.5);
    expect(res.issues).toHaveLength(0);
  });

  it('emite alerta TEXT_BELOW_MIN_HEIGHT quando texto fica menor que 3,5 mm', () => {
    const res = convertTextToPolylines(
      {
        text: 'TEXTO MICRO',
        fontId: 'bebas',
        face: 'top',
        sizePercent: 12,
        posXPercent: 50,
        posYPercent: 50,
        rotationDeg: 0,
      },
      sampleFace,
      3.5,
    );

    expect(res.issues.some((i) => i.code === 'TEXT_BELOW_MIN_HEIGHT')).toBe(true);
  });

  it('emite alerta OUTSIDE_SAFE_ZONE quando texto invade margem de segurança', () => {
    const res = convertTextToPolylines(
      {
        text: 'BORDA',
        fontId: 'cinzel',
        face: 'top',
        sizePercent: 90,
        posXPercent: 92,
        posYPercent: 50,
        rotationDeg: 0,
      },
      sampleFace,
      3.5,
    );

    expect(res.issues.some((i) => i.code === 'OUTSIDE_SAFE_ZONE')).toBe(true);
  });
});
