import { describe, expect, it } from 'vitest';
import { exportBoxToDxf } from '../index';

describe('DXF R12 Writer (SmartCarve compatibility)', () => {
  it('gera DXF R12 válido em mm, CRLF, ordem GRAVACAO->VINCO->CORTE e zero SPLINE/TEXT', () => {
    const { dxfContent, fileName } = exportBoxToDxf(
      {
        modelSlug: 'tampa-articulada',
        materialCode: 'kraft',
        widthMm: 120,
        depthMm: 90,
        heightMm: 60,
        lidStyle: 'flat',
        qty: 25,
        textEngraving: {
          text: 'CAFÉ ARTESANAL',
          fontId: 'playfair',
          face: 'top',
          sizePercent: 85,
          posXPercent: 50,
          posYPercent: 50,
          rotationDeg: 0,
        },
      },
      1042,
    );

    expect(fileName).toBe('PEDIDO_1042_KRAFT_120x90x60mm.dxf');
    expect(dxfContent).toContain('\r\n');
    expect(dxfContent).toContain('$ACADVER\r\n1\r\nAC1009');
    expect(dxfContent).toContain('$INSUNITS\r\n70\r\n4');
    expect(dxfContent).toContain('$MEASUREMENT\r\n70\r\n1');

    // Proibido SPLINE, TEXT ou MTEXT
    expect(dxfContent).not.toContain('\r\nSPLINE\r\n');
    expect(dxfContent).not.toContain('\r\nTEXT\r\n');
    expect(dxfContent).not.toContain('\r\nMTEXT\r\n');

    // Ordem de processamento no SmartCarve: GRAVACAO -> VINCO -> CORTE
    const entitiesPart = dxfContent.split('ENTITIES')[1] ?? '';
    const idxGrav = entitiesPart.indexOf(
      'POLYLINE\r\n8\r\nGRAVACAO\r\n62\r\n3\r\n66\r\n1\r\n70\r\n1',
    );
    const idxVinco = entitiesPart.indexOf('LINE\r\n8\r\nVINCO\r\n62\r\n5');
    const idxCorte = entitiesPart.indexOf(
      'POLYLINE\r\n8\r\nCORTE\r\n62\r\n1\r\n66\r\n1\r\n70\r\n1',
    );

    expect(idxGrav).toBeGreaterThan(-1);
    expect(idxVinco).toBeGreaterThan(idxGrav);
    expect(idxCorte).toBeGreaterThan(idxVinco);
    expect(dxfContent.trimEnd().endsWith('EOF')).toBe(true);
  });

  it('exporta múltiplas personalizações (logo + texto na mesma face + texto extra na frente)', () => {
    const { dxfContent, design } = exportBoxToDxf(
      {
        modelSlug: 'tampa-articulada',
        materialCode: 'kraft',
        widthMm: 140,
        depthMm: 100,
        heightMm: 70,
        lidStyle: 'flat',
        qty: 25,
        logoEngravings: [
          {
            paths: [
              [
                [-0.5, -0.5],
                [0.5, -0.5],
                [0.5, 0.5],
                [-0.5, 0.5],
              ],
            ],
            aspect: 1,
            face: 'top',
            sizePercent: 30,
            posXPercent: 50,
            posYPercent: 35,
            rotationDeg: 0,
            isYDown: true,
          },
        ],
        textEngravings: [
          {
            text: 'LINHA TAMPA',
            fontId: 'montserrat',
            face: 'top',
            sizePercent: 60,
            posXPercent: 50,
            posYPercent: 72,
            rotationDeg: 0,
          },
          {
            text: 'FRENTE',
            fontId: 'bebas',
            face: 'front',
            sizePercent: 65,
            posXPercent: 50,
            posYPercent: 50,
            rotationDeg: 0,
          },
        ],
      },
      1099,
    );

    expect(design.layers.engrave.length).toBeGreaterThan(10);
    expect(dxfContent).toContain('POLYLINE\r\n8\r\nGRAVACAO\r\n62\r\n3\r\n66\r\n1\r\n70\r\n1');
  });
});
