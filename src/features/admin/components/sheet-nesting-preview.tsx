import type { NestedSheet } from '@/lib/cad/nesting';

export interface SheetNestingPreviewProps {
  sheet: NestedSheet;
  sheetWidthMm: number;
  sheetHeightMm: number;
  marginMm: number;
}

/**
 * Cor estável por pedido (HSL derivado do número do pedido) para distinguir peças na chapa.
 */
export function getOrderColor(orderId: number): string {
  return `hsl(${(orderId * 47) % 360} 62% 52%)`;
}

/**
 * Prévia SVG responsiva de uma chapa em milímetros (eixo Y do CAD invertido para a tela),
 * com legenda e rótulo `#pedido` em cada peça posicionada.
 */
export function SheetNestingPreview({
  sheet,
  sheetWidthMm,
  sheetHeightMm,
  marginMm,
}: SheetNestingPreviewProps) {
  const labelSize = Math.max(8, Math.min(sheetWidthMm, sheetHeightMm) * 0.025);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-extrabold text-ink">Chapa {sheet.index}</span>
        <span className="font-semibold text-muted">
          {sheet.placements.length} peça(s) • aproveitamento {sheet.utilizationPct.toFixed(1)}%
        </span>
      </div>

      <svg
        viewBox={`0 0 ${sheetWidthMm} ${sheetHeightMm}`}
        role="img"
        aria-label={`Chapa ${sheet.index} com ${sheet.placements.length} peças`}
        className="h-auto max-h-[60dvh] w-full rounded-xl border border-border bg-surface-muted"
      >
        <rect
          x={marginMm}
          y={marginMm}
          width={Math.max(0, sheetWidthMm - 2 * marginMm)}
          height={Math.max(0, sheetHeightMm - 2 * marginMm)}
          fill="none"
          stroke="currentColor"
          strokeOpacity={0.25}
          strokeDasharray="6 4"
          className="text-ink"
        />
        {sheet.placements.map((p) => {
          const color = getOrderColor(p.orderId);
          const y = sheetHeightMm - p.y - p.heightMm;
          const showLabel = p.widthMm > labelSize * 3 && p.heightMm > labelSize * 1.5;
          return (
            <g key={p.partId}>
              <title>{`${p.label} • ${p.widthMm.toFixed(0)}×${p.heightMm.toFixed(0)} mm${p.rotated90 ? ' (girada 90°)' : ''}`}</title>
              <rect
                x={p.x}
                y={y}
                width={p.widthMm}
                height={p.heightMm}
                fill={color}
                fillOpacity={0.28}
                stroke={color}
                strokeWidth={Math.max(1, sheetWidthMm / 600)}
              />
              {showLabel ? (
                <text
                  x={p.x + p.widthMm / 2}
                  y={y + p.heightMm / 2}
                  fontSize={labelSize}
                  fontWeight={700}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="currentColor"
                  className="pointer-events-none text-ink"
                >
                  #{p.orderId}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
SheetNestingPreview.displayName = 'SheetNestingPreview';
