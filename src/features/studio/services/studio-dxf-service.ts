import type { CadRequestInput } from '@/lib/cad/types';
import type { StudioLogoLayer, StudioState, StudioTextLayer } from '../types';

/**
 * Converte todas as camadas do Estúdio 3D (cm) para o contrato CAD em milímetros (`mm`).
 */
export function studioStateToCadRequest(state: StudioState): CadRequestInput {
  const textEngravings = state.layers
    .filter((l): l is StudioTextLayer => l.kind === 'text' && l.text.trim().length > 0)
    .map((l) => ({
      text: l.text,
      fontId: l.fontId,
      face: l.face,
      sizePercent: l.sizePercent,
      posXPercent: l.posXPercent,
      posYPercent: l.posYPercent,
      rotationDeg: l.rotationDeg,
    }));

  const logoEngravings = state.layers
    .filter((l): l is StudioLogoLayer => l.kind === 'logo' && l.paths.length > 0)
    .map((l) => ({
      paths: l.paths,
      aspect: l.aspect,
      face: l.face,
      sizePercent: l.sizePercent,
      posXPercent: l.posXPercent,
      posYPercent: l.posYPercent,
      rotationDeg: l.rotationDeg,
      isYDown: true,
    }));

  return {
    modelSlug: state.modelSlug,
    materialCode: state.materialCode,
    widthMm: Math.round(state.widthCm * 10 * 10) / 10,
    depthMm: Math.round(state.depthCm * 10 * 10) / 10,
    heightMm: Math.round(state.heightCm * 10 * 10) / 10,
    lidStyle: state.lidStyle,
    qty: state.qty,
    textEngravings,
    logoEngravings,
  };
}

/**
 * Solicita a geração do `.DXF` R12 para teste administrativo via rota privada `/api/dxf/export`.
 */
export async function downloadStudioDxf(state: StudioState): Promise<string> {
  const payload = studioStateToCadRequest(state);
  const res = await fetch('/api/dxf/export', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error ?? `Acesso negado ou erro HTTP ${res.status}`);
  }

  const disposition = res.headers.get('Content-Disposition') ?? '';
  const match = /filename="([^"]+)"/.exec(disposition);
  const fileName = match?.[1] ?? 'okiitech-smartcarve.dxf';

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
  return fileName;
}
