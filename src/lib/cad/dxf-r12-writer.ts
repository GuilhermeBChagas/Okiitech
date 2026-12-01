import type { BoundingBox2D, Polyline2D, Segment2D } from './types';

function fmt(n: number): string {
  const fixed = n.toFixed(3);
  return fixed === '-0.000' ? '0.000' : fixed;
}

function pushPolylineEntity(
  out: string[],
  layer: 'GRAVACAO' | 'CORTE',
  aciColor: number,
  poly: Polyline2D,
): void {
  if (poly.points.length < 2) return;
  const flag = poly.closed ? '1' : '0';

  out.push(
    '0',
    'POLYLINE',
    '8',
    layer,
    '62',
    String(aciColor),
    '66',
    '1',
    '70',
    flag,
    '10',
    '0.000',
    '20',
    '0.000',
    '30',
    '0.000',
  );

  for (const [x, y] of poly.points) {
    out.push('0', 'VERTEX', '8', layer, '10', fmt(x), '20', fmt(y), '30', '0.000');
  }

  out.push('0', 'SEQEND', '8', layer);
}

function pushLineEntity(out: string[], layer: 'VINCO', aciColor: number, seg: Segment2D): void {
  out.push(
    '0',
    'LINE',
    '8',
    layer,
    '62',
    String(aciColor),
    '10',
    fmt(seg[0]),
    '20',
    fmt(seg[1]),
    '30',
    '0.000',
    '11',
    fmt(seg[2]),
    '21',
    fmt(seg[3]),
    '31',
    '0.000',
  );
}

export interface DxfWriterInput {
  engrave: readonly Polyline2D[];
  crease: readonly Segment2D[];
  cut: readonly Polyline2D[];
  boundingBox: BoundingBox2D;
}

/**
 * Gera arquivo **AutoCAD DXF R12 (`AC1009`)** em milímetros (`$INSUNITS = 4`, `$MEASUREMENT = 1`),
 * calibrado para o **SmartCarve**:
 * 1. `GRAVACAO` (ACI `3` — Verde) em `POLYLINE` fechada (`70 = 1`)
 * 2. `VINCO` (ACI `5` — Azul) em `LINE`
 * 3. `CORTE` (ACI `1` — Vermelho) em `POLYLINE` fechada (`70 = 1`)
 * Sem `SPLINE`, `TEXT` ou `MTEXT`.
 */
export function writeDxfR12(input: DxfWriterInput): string {
  const out: string[] = [
    // HEADER
    '0',
    'SECTION',
    '2',
    'HEADER',
    '9',
    '$ACADVER',
    '1',
    'AC1009',
    '9',
    '$INSUNITS',
    '70',
    '4',
    '9',
    '$MEASUREMENT',
    '70',
    '1',
    '9',
    '$EXTMIN',
    '10',
    fmt(input.boundingBox.minX),
    '20',
    fmt(input.boundingBox.minY),
    '30',
    '0.000',
    '9',
    '$EXTMAX',
    '10',
    fmt(input.boundingBox.maxX),
    '20',
    fmt(input.boundingBox.maxY),
    '30',
    '0.000',
    '0',
    'ENDSEC',

    // TABLES
    '0',
    'SECTION',
    '2',
    'TABLES',
    '0',
    'TABLE',
    '2',
    'LTYPE',
    '70',
    '1',
    '0',
    'LTYPE',
    '2',
    'CONTINUOUS',
    '70',
    '0',
    '3',
    'Solid line',
    '72',
    '65',
    '73',
    '0',
    '40',
    '0.0',
    '0',
    'ENDTAB',
    '0',
    'TABLE',
    '2',
    'LAYER',
    '70',
    '3',
    '0',
    'LAYER',
    '2',
    'GRAVACAO',
    '70',
    '0',
    '62',
    '3',
    '6',
    'CONTINUOUS',
    '0',
    'LAYER',
    '2',
    'VINCO',
    '70',
    '0',
    '62',
    '5',
    '6',
    'CONTINUOUS',
    '0',
    'LAYER',
    '2',
    'CORTE',
    '70',
    '0',
    '62',
    '1',
    '6',
    'CONTINUOUS',
    '0',
    'ENDTAB',
    '0',
    'ENDSEC',

    // ENTITIES (ordem obrigatória SmartCarve: GRAVACAO -> VINCO -> CORTE)
    '0',
    'SECTION',
    '2',
    'ENTITIES',
  ];

  for (const poly of input.engrave) {
    pushPolylineEntity(out, 'GRAVACAO', 3, poly);
  }

  for (const seg of input.crease) {
    pushLineEntity(out, 'VINCO', 5, seg);
  }

  for (const poly of input.cut) {
    pushPolylineEntity(out, 'CORTE', 1, poly);
  }

  out.push('0', 'ENDSEC', '0', 'EOF');
  return `${out.join('\r\n')}\r\n`;
}
