import { describe, expect, it } from 'vitest';
import { getMaterialByCode } from '@/config/app';
import { buildKraftCubeModel } from '../models/kraft-cube';
import { buildKraftHingedModel } from '../models/kraft-hinged';
import { buildFingerEdge, buildMdfFingerJointModel } from '../models/mdf-finger-joint';

describe('CAD parametric box models', () => {
  it('gera Caixa Tampa Articulada Kraft com contorno único fechado e vinco contínuo', () => {
    const kraft = getMaterialByCode('kraft')!;
    const out = buildKraftHingedModel(120, 90, 60, kraft);
    expect(out.cut).toHaveLength(1);
    expect(out.cut[0]?.closed).toBe(true);
    expect(out.crease).toHaveLength(10);
    expect(out.faces.top.safeMarginMm).toBeGreaterThanOrEqual(8);
  });

  it('gera vinco picotado (dashed) quando configurado no material', () => {
    const papelao = { ...getMaterialByCode('papelao')!, creaseMode: 'dashed' as const };
    const out = buildKraftCubeModel(100, 100, 100, papelao);
    expect(out.cut).toHaveLength(1);
    expect(out.crease.length).toBeGreaterThan(20);
  });

  it('compensa exatamente kerfMm nos dentes macho e fêmea do MDF', () => {
    const kerf = 0.2;
    const pts = buildFingerEdge(0, 0, 90, 0, 3, 3, false, kerf);
    // Dente 0 (macho, off=0): vai de x=0 até x=30 + kerf/2 = 30.1
    expect(pts[0]).toEqual([0, 0]);
    expect(pts[1]?.[0]).toBeCloseTo(30.1, 4);
    // Ranhura 1 (fêmea, off=3): vai de x=30 + kerf/2 = 30.1 até x=60 - kerf/2 = 59.9
    expect(pts[2]?.[0]).toBeCloseTo(30.1, 4);
    expect(pts[2]?.[1]).toBeCloseTo(3, 4);
    expect(pts[3]?.[0]).toBeCloseTo(59.9, 4);
  });

  it('gera MDF 3mm e 6mm com 6 peças (flat) ou 7 peças (inset) e safeMargin adequada', () => {
    const mdf3 = getMaterialByCode('mdf-3-cru')!;
    const mdf6 = getMaterialByCode('mdf-6-branco')!;

    const outFlat = buildMdfFingerJointModel(150, 110, 70, mdf3, 'flat');
    expect(outFlat.cut).toHaveLength(6);
    expect(outFlat.faces.front.safeMarginMm).toBeGreaterThanOrEqual(10);

    const outInset = buildMdfFingerJointModel(200, 150, 100, mdf6, 'inset');
    expect(outInset.cut).toHaveLength(7);
    expect(outInset.issues).toHaveLength(0);
    expect(outInset.faces.front.safeMarginMm).toBeGreaterThanOrEqual(14);
  });
});
