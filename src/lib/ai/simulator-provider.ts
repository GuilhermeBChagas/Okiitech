/**
 * Fallback de desenvolvimento quando `GEMINI_API_KEY` não está configurada.
 * Permite testar cota diária, cache SHA-256, upload no Storage e circuit breaker.
 */
export function generateWithAiSimulator(params: { imageBase64: string; mimeType: string }): {
  buffer: Buffer;
  mimeType: string;
} {
  return {
    buffer: Buffer.from(params.imageBase64, 'base64'),
    mimeType: params.mimeType,
  };
}
