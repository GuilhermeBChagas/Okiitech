import { describe, expect, it } from 'vitest';
import { generateBoxCadDesign } from '../index';
import {
  buildSheetUnifiedDxf,
  extractNestableParts,
  type NestablePart,
  type NestPlacement,
  nestParts,
} from '../nesting';
import type { CadRequestInput, SheetConfig } from '../types';

const UNBOUNDED: SheetConfig = {
  paperSheetWidthMm: 100000,
  paperSheetHeightMm: 100000,
  paperMarginMm: 0,
  mdfMaxWidthMm: 100000,
  mdfMaxHeightMm: 100000,
  minTextHeightMm: 3.5,
};

function makeDesign(
  input: Partial<CadRequestInput> & Pick<CadRequestInput, 'modelSlug' | 'materialCode'>,
) {
  return generateBoxCadDesign(
    {
      widthMm: 100,
      depthMm: 80,
      heightMm: 50,
      lidStyle: 'flat',
      qty: 1,
      ...input,
    } as CadRequestInput,
    { sheetConfig: UNBOUNDED },
  );
}

function rectOverlap(a: NestPlacement, b: NestPlacement): boolean {
  return (
    a.x < b.x + b.widthMm - 1e-6 &&
    a.x + a.widthMm > b.x + 1e-6 &&
    a.y < b.y + b.heightMm - 1e-6 &&
    a.y + a.heightMm > b.y + 1e-6
  );
}

function makePart(id: string, w: number, h: number): NestablePart {
  return {
    id,
    orderItemId: 'item-1',
    orderId: 1,
    label: id,
    kind: 'box',
    widthMm: w,
    heightMm: h,
    cut: [
      {
        closed: true,
        points: [
          [0, 0],
          [w, 0],
          [w, h],
          [0, h],
        ],
      },
    ],
    crease: [],
    engrave: [],
  };
}

describe('Nesting 2D (MaxRects BSSF)', () => {
  it('posiciona peças sem sobreposição, respeitando margem e espaçamento', () => {
    const parts = Array.from({ length: 12 }, (_, i) => makePart(`p${i}`, 90, 60));
    const cfg = { widthMm: 400, heightMm: 300, marginMm: 10, gapMm: 4 };
    const result = nestParts(parts, cfg);

    expect(result.unplaced).toHaveLength(0);
    const all = result.sheets.flatMap((s) => s.placements);
    expect(all).toHaveLength(12);

    for (const sheet of result.sheets) {
      for (const p of sheet.placements) {
        expect(p.x).toBeGreaterThanOrEqual(cfg.marginMm - 1e-6);
        expect(p.y).toBeGreaterThanOrEqual(cfg.marginMm - 1e-6);
        expect(p.x + p.widthMm).toBeLessThanOrEqual(cfg.widthMm - cfg.marginMm + 1e-6);
        expect(p.y + p.heightMm).toBeLessThanOrEqual(cfg.heightMm - cfg.marginMm + 1e-6);
      }
      for (let i = 0; i < sheet.placements.length; i++) {
        for (let j = i + 1; j < sheet.placements.length; j++) {
          const a = sheet.placements[i]!;
          const b = sheet.placements[j]!;
          // Com espaçamento de 4 mm, os retângulos inflados não podem se sobrepor.
          const inflated = (p: NestPlacement): NestPlacement => ({
            ...p,
            widthMm: p.widthMm + cfg.gapMm,
            heightMm: p.heightMm + cfg.gapMm,
          });
          expect(rectOverlap(inflated(a), inflated(b))).toBe(false);
        }
      }
    }
  });

  it('gira 90° quando só assim a peça cabe na chapa', () => {
    const result = nestParts([makePart('longa', 280, 40)], {
      widthMm: 100,
      heightMm: 300,
      marginMm: 5,
      gapMm: 2,
    });
    expect(result.unplaced).toHaveLength(0);
    const placement = result.sheets[0]!.placements[0]!;
    expect(placement.rotated90).toBe(true);
    expect(placement.widthMm).toBeCloseTo(40);
    expect(placement.heightMm).toBeCloseTo(280);
  });

  it('abre novas chapas quando necessário e reporta peça maior que a chapa', () => {
    const parts = [
      ...Array.from({ length: 5 }, (_, i) => makePart(`a${i}`, 90, 90)),
      makePart('gigante', 900, 900),
    ];
    const result = nestParts(parts, { widthMm: 200, heightMm: 200, marginMm: 5, gapMm: 2 });

    expect(result.unplaced.map((u) => u.partId)).toEqual(['gigante']);
    expect(result.sheets.length).toBeGreaterThan(1);
    expect(result.sheets.flatMap((s) => s.placements)).toHaveLength(5);
  });

  it('expande qty em peças por unidade (Kraft) e por painel no MDF (by_part)', () => {
    const kraft = makeDesign({ modelSlug: 'tampa-articulada', materialCode: 'kraft' });
    const kraftParts = extractNestableParts(
      { orderItemId: 'k1', orderId: 10, label: '#10 Kraft', design: kraft, qty: 3 },
      'by_part',
    );
    expect(kraftParts).toHaveLength(3);
    expect(kraftParts.every((p) => p.kind === 'box')).toBe(true);

    const mdf = makeDesign({ modelSlug: 'rigida-mdf', materialCode: 'mdf-3-branco' });
    const byPart = extractNestableParts(
      { orderItemId: 'm1', orderId: 11, label: '#11 MDF', design: mdf, qty: 2 },
      'by_part',
    );
    expect(byPart).toHaveLength(mdf.layers.cut.length * 2);
    expect(byPart.every((p) => p.kind === 'panel')).toBe(true);

    const byBox = extractNestableParts(
      { orderItemId: 'm1', orderId: 11, label: '#11 MDF', design: mdf, qty: 2 },
      'by_box',
    );
    expect(byBox).toHaveLength(2);
  });

  it('acopla a gravação ao painel correto no MDF por peça', () => {
    const mdf = makeDesign({
      modelSlug: 'rigida-mdf',
      materialCode: 'mdf-3-branco',
      widthMm: 150,
      depthMm: 110,
      heightMm: 70,
      textEngravings: [
        {
          text: 'OKII',
          fontId: 'montserrat',
          face: 'top',
          sizePercent: 60,
          posXPercent: 50,
          posYPercent: 50,
          rotationDeg: 0,
        },
      ],
    });
    const parts = extractNestableParts(
      { orderItemId: 'm1', orderId: 1, label: '#1 MDF', design: mdf, qty: 1 },
      'by_part',
    );

    const withEngrave = parts.filter((p) => p.engrave.length > 0);
    expect(withEngrave).toHaveLength(1);
    const lid = withEngrave[0]!;
    expect(lid.label).toContain('Tampa');
    for (const poly of lid.engrave) {
      for (const [x, y] of poly.points) {
        expect(x).toBeGreaterThanOrEqual(-1e-3);
        expect(x).toBeLessThanOrEqual(lid.widthMm + 1e-3);
        expect(y).toBeGreaterThanOrEqual(-1e-3);
        expect(y).toBeLessThanOrEqual(lid.heightMm + 1e-3);
      }
    }
  });

  it('gera DXF R12 unificado com cabeçalho SmartCarve e todas as peças', () => {
    const kraft = makeDesign({ modelSlug: 'tampa-articulada', materialCode: 'kraft' });
    const parts = extractNestableParts(
      { orderItemId: 'k1', orderId: 10, label: '#10 Kraft', design: kraft, qty: 4 },
      'by_box',
    );
    const result = nestParts(parts, { widthMm: 660, heightMm: 960, marginMm: 10, gapMm: 4 });
    expect(result.sheets).toHaveLength(1);

    const layeredParts = new Map(parts.map((p) => [p.id, p]));
    const firstPart = parts[0]!;
    layeredParts.set(firstPart.id, {
      ...firstPart,
      engrave: [
        {
          closed: true,
          points: [
            [0, 0],
            [1, 0],
            [1, 1],
          ],
        },
      ],
      crease: [[0, 0, 1, 1]],
    });
    const dxf = buildSheetUnifiedDxf(result.sheets[0]!, layeredParts);
    expect(dxf).toContain('$ACADVER\r\n1\r\nAC1009');
    expect(dxf).toContain('$INSUNITS\r\n70\r\n4');
    expect(dxf).toContain('$MEASUREMENT\r\n70\r\n1');
    expect(dxf).not.toContain('\r\nSPLINE\r\n');

    const entities = dxf.split('2\r\nENTITIES\r\n')[1]!;
    const entityLayers = Array.from(
      entities.matchAll(/(?:^|\r\n)0\r\n(?:POLYLINE|LINE)\r\n8\r\n(GRAVACAO|VINCO|CORTE)\r\n/g),
      (match) => match[1],
    );
    expect(entityLayers).toContain('GRAVACAO');
    expect(entityLayers).toContain('VINCO');
    expect(entityLayers).toContain('CORTE');
    expect([...new Set(entityLayers)]).toEqual(['GRAVACAO', 'VINCO', 'CORTE']);
    expect(entityLayers.filter((layer) => layer === 'CORTE')).toHaveLength(
      parts.reduce((acc, p) => acc + p.cut.length, 0),
    );
  });
});
