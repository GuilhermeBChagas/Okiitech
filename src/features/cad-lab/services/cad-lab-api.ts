import type { CadRequestInput } from '@/lib/cad/types';
import type { CadLabFormState, CadLabPreviewResponse } from '../types';

/**
 * Converte o estado de formulário (cm na UI) para o contrato CAD em milímetros (`mm`).
 */
export function formStateToCadRequest(state: CadLabFormState): CadRequestInput {
  return {
    modelSlug: state.modelSlug,
    materialCode: state.materialCode,
    widthMm: Math.round(state.widthCm * 10 * 10) / 10,
    depthMm: Math.round(state.depthCm * 10 * 10) / 10,
    heightMm: Math.round(state.heightCm * 10 * 10) / 10,
    lidStyle: state.lidStyle,
    qty: state.qty,
    calibration: {
      kerfMm: state.kerfMm,
      creaseMode: state.creaseMode,
      creaseDashMm: state.creaseDashMm,
      creaseGapMm: state.creaseGapMm,
    },
    textEngraving: {
      text: state.text,
      fontId: state.fontId,
      face: state.face,
      sizePercent: state.sizePercent,
      posXPercent: state.posXPercent,
      posYPercent: state.posYPercent,
      rotationDeg: state.rotationDeg,
    },
    logoEngraving:
      state.logo && state.logo.paths.length > 0
        ? {
            paths: state.logo.paths,
            aspect: state.logo.aspect,
            face: state.logo.face,
            sizePercent: state.logo.sizePercent,
            posXPercent: state.logo.posXPercent,
            posYPercent: state.logo.posYPercent,
            rotationDeg: state.logo.rotationDeg,
            isYDown: true,
          }
        : undefined,
  };
}

/**
 * Solicita a prévia vetorial SVG e métricas CAD ao servidor.
 */
export async function fetchCadPreview(state: CadLabFormState): Promise<CadLabPreviewResponse> {
  const payload = formStateToCadRequest(state);
  const res = await fetch('/api/dxf/preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error ?? `Erro HTTP ${res.status}`);
  }
  return (await res.json()) as CadLabPreviewResponse;
}

/**
 * Faz o download do arquivo `.DXF` R12 gerado no servidor para o SmartCarve.
 */
export async function downloadCadDxf(state: CadLabFormState): Promise<string> {
  const payload = formStateToCadRequest(state);
  const res = await fetch('/api/dxf/export', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error ?? `Erro HTTP ${res.status}`);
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
