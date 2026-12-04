const GENERIC_IMAGE_NAME_RE =
  /whatsapp\s*image|img[_-\s]?\d|dsc[_-\s]?\d|pxl[_-\s]?\d|screenshot|captura|photo|image\b|untitled|^[0-9a-f-]{12,}$/i;

/**
 * Converte nomes técnicos ou genéricos de arquivo (ex: "WhatsApp Image 2026...")
 * em rótulos curtos e fáceis de identificar no Estúdio.
 */
export function formatFriendlyLogoName(fileName: string, index: number): string {
  const withoutExt = fileName.replace(/\.[^.]+$/, '').trim();
  if (!withoutExt || GENERIC_IMAGE_NAME_RE.test(withoutExt)) {
    return `Arte ${index}`;
  }

  const cleaned = withoutExt.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    return `Arte ${index}`;
  }

  const capitalized = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  if (capitalized.length <= 22) {
    return capitalized;
  }
  return `${capitalized.slice(0, 21).trimEnd()}…`;
}

/**
 * Gera uma miniatura compacta (96×96) preservando proporção e transparência de uma imagem raster.
 */
export function createRasterThumbnailDataUrl(img: HTMLImageElement): string | undefined {
  if (typeof document === 'undefined') return undefined;
  const maxDim = 96;
  const w = Math.max(1, img.naturalWidth || img.width || maxDim);
  const h = Math.max(1, img.naturalHeight || img.height || maxDim);
  const scale = Math.min(maxDim / w, maxDim / h, 1);
  const tw = Math.max(12, Math.round(w * scale));
  const th = Math.max(12, Math.round(h * scale));

  const canvas = document.createElement('canvas');
  canvas.width = tw;
  canvas.height = th;
  const ctx = canvas.getContext('2d');
  if (!ctx) return undefined;
  ctx.clearRect(0, 0, tw, th);
  ctx.drawImage(img, 0, 0, tw, th);
  return canvas.toDataURL('image/png');
}

/**
 * Gera Data URL segura para prévia em miniatura de arquivos `.SVG` leves.
 */
export function createSvgThumbnailDataUrl(svgText: string): string | undefined {
  if (!svgText || svgText.length > 120_000) return undefined;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`;
}
