import { getFontOption } from '@/config/fonts';
import type { StudioLayer, StudioLogoLayer, StudioTextLayer } from '../types';

/**
 * Desenha uma camada de logo (vetor/contorno ou preenchimento) no contexto Canvas 2D da face.
 */
export function drawLogoLayer(
  ctx: CanvasRenderingContext2D,
  logo: StudioLogoLayer,
  cw: number,
  ch: number,
  pxPerMm: number,
  burnHex: string,
): void {
  if (logo.paths.length === 0) return;

  const pct = logo.sizePercent / 100;
  const lx = (logo.posXPercent / 100) * cw;
  const ly = (logo.posYPercent / 100) * ch;
  const rot = (logo.rotationDeg * Math.PI) / 180;

  const maxW = cw * pct;
  const maxH = ch * pct;
  let dw = maxW;
  let dh = dw / Math.max(0.1, logo.aspect);
  if (dh > maxH) {
    dh = maxH;
    dw = dh * logo.aspect;
  }

  const traceLogoPath = () => {
    ctx.beginPath();
    for (const loop of logo.paths) {
      loop.forEach(([nx, ny], idx) => {
        if (idx === 0) ctx.moveTo(nx * dw, ny * dh);
        else ctx.lineTo(nx * dw, ny * dh);
      });
      ctx.closePath();
    }
  };

  ctx.save();
  ctx.translate(lx, ly);
  ctx.rotate(rot);

  // Micro-rebaixo sutil
  ctx.save();
  ctx.translate(0, 0.7);
  traceLogoPath();
  if (logo.style === 'fill') {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill('evenodd');
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = Math.max(1.1, pxPerMm * 0.26);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  ctx.restore();

  // Queima térmica principal
  ctx.shadowColor = 'rgba(59, 32, 12, 0.26)';
  ctx.shadowBlur =
    logo.style === 'fill' ? Math.max(0.6, pxPerMm * 0.12) : Math.max(1.2, pxPerMm * 0.25);
  traceLogoPath();
  if (logo.style === 'fill') {
    ctx.fillStyle = burnHex;
    ctx.fill('evenodd');
  } else {
    ctx.strokeStyle = burnHex;
    ctx.lineWidth = Math.max(1.1, pxPerMm * 0.26);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Desenha uma camada de texto (contorno ou preenchimento) no contexto Canvas 2D da face.
 */
export function drawTextLayer(
  ctx: CanvasRenderingContext2D,
  textLayer: StudioTextLayer,
  cw: number,
  ch: number,
  pxPerMm: number,
  safeMarginMm: number,
  burnHex: string,
): void {
  if (!textLayer.text.trim()) return;

  const fontOpt = getFontOption(textLayer.fontId);
  const sizeScale = textLayer.sizePercent / 100;
  const tx = (textLayer.posXPercent / 100) * cw;
  const ty = (textLayer.posYPercent / 100) * ch;
  const rot = (textLayer.rotationDeg * Math.PI) / 180;
  const lines = textLayer.text.split(/\r?\n/);
  const basePx = Math.min(cw, ch) * 0.16 * sizeScale;

  ctx.save();
  ctx.translate(tx, ty);
  ctx.rotate(rot);
  ctx.font = `700 ${basePx.toFixed(1)}px "${fontOpt.cssFamily}", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const lh = basePx * 1.24;
  const startY = -((lines.length - 1) * lh) / 2;
  const maxW = Math.max(20, cw - safeMarginMm * 2 * pxPerMm);

  if (textLayer.style === 'line') {
    ctx.lineWidth = Math.max(1.2, pxPerMm * 0.24);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    lines.forEach((line, idx) => {
      ctx.strokeText(line, 0, startY + idx * lh + 0.7, maxW);
    });

    ctx.shadowColor = 'rgba(59, 32, 12, 0.26)';
    ctx.shadowBlur = Math.max(1.2, pxPerMm * 0.25);
    ctx.strokeStyle = burnHex;
    lines.forEach((line, idx) => {
      ctx.strokeText(line, 0, startY + idx * lh, maxW);
    });
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    lines.forEach((line, idx) => {
      ctx.fillText(line, 0, startY + idx * lh + 0.7, maxW);
    });

    ctx.shadowColor = 'rgba(59, 32, 12, 0.26)';
    ctx.shadowBlur = Math.max(1.2, pxPerMm * 0.25);
    ctx.fillStyle = burnHex;
    lines.forEach((line, idx) => {
      ctx.fillText(line, 0, startY + idx * lh, maxW);
    });
  }

  ctx.restore();
}

/**
 * Mede o retângulo visual ocupado pela camada em porcentagem da face (`0..100%`),
 * usando exatamente a mesma métrica de escala e fonte de `drawLogoLayer` e `drawTextLayer`.
 */
export function measureLayerVisualBoxPct(
  ctx: CanvasRenderingContext2D,
  layer: StudioLayer,
  cw: number,
  ch: number,
  pxPerMm: number,
  safeMarginMm: number,
): { widthPct: number; heightPct: number } {
  if (layer.kind === 'logo') {
    const pct = layer.sizePercent / 100;
    const maxW = cw * pct;
    const maxH = ch * pct;
    let dw = maxW;
    let dh = dw / Math.max(0.1, layer.aspect);
    if (dh > maxH) {
      dh = maxH;
      dw = dh * layer.aspect;
    }
    return {
      widthPct: Math.min(96, (dw / Math.max(1, cw)) * 100),
      heightPct: Math.min(96, (dh / Math.max(1, ch)) * 100),
    };
  }

  const fontOpt = getFontOption(layer.fontId);
  const sizeScale = layer.sizePercent / 100;
  const basePx = Math.min(cw, ch) * 0.16 * sizeScale;
  const lh = basePx * 1.24;
  const maxW = Math.max(20, cw - safeMarginMm * 2 * pxPerMm);
  const lines = layer.text.split(/\r?\n/);

  ctx.save();
  ctx.font = `700 ${basePx.toFixed(1)}px "${fontOpt.cssFamily}", sans-serif`;
  const widestPx = Math.max(
    basePx * 0.6,
    ...lines.map((line) => Math.min(maxW, ctx.measureText(line).width)),
  );
  ctx.restore();

  const totalHeightPx = Math.max(basePx, (lines.length - 1) * lh + basePx * 1.05);
  return {
    widthPct: Math.min(96, (widestPx / Math.max(1, cw)) * 100),
    heightPct: Math.min(96, (totalHeightPx / Math.max(1, ch)) * 100),
  };
}
