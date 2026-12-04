import type { StudioMockupScene } from './types';

export function parseImageDataUrl(dataUrl: string): {
  mimeType: string;
  base64: string;
} {
  const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) {
    throw new Error('Data URL de imagem inválida.');
  }
  const rawMime = match[1] === 'image/jpg' ? 'image/jpeg' : match[1]!;
  return {
    mimeType: rawMime,
    base64: match[2]!,
  };
}

export function buildStudioMockupPrompt(params: {
  scene: StudioMockupScene;
  materialName: string;
  dimensionsCm: string;
}): string {
  const sceneDesc =
    params.scene === 'rustic_table'
      ? 'sobre uma mesa rústica de madeira natural com iluminação lateral suave de manhã, profundidade de campo cinematográfica e ambiente de ateliê artesanal'
      : params.scene === 'white_studio'
        ? 'em um estúdio fotográfico branco infinito de e-commerce profissional, com luz difusa suave e sombra realista de contato no piso'
        : 'compondo um kit presente elegante sobre superfície neutra clara, acompanhada de fita de cetim discreta e folhas secas ao fundo fora de foco';

  return [
    `Transforme esta prévia 3D da embalagem personalizada (${params.materialName}, medidas ${params.dimensionsCm}) em uma fotografia publicitária hiper-realista de produto, posicionada ${sceneDesc}.`,
    'REGRA CRÍTICA: preserve exatamente a geometria, proporções, textura do material e TODAS as gravações a laser (textos e logotipos) exatamente como aparecem na imagem de referência, sem alterar letras ou adicionar marcas d’água.',
  ].join(' ');
}

export function buildCleanLogoPrompt(): string {
  return [
    'Converta esta imagem de logotipo ou brasão em uma arte vetorial 2D monocromática chapada (estilo carimbo/silhueta com preenchimento sólido puro), estritamente PRETO PURO (#000000) sobre fundo BRANCO PURO (#FFFFFF), pronta para gravação a laser CO₂.',
    'REGRA DE TRAÇO: mantenha letras, números, faixas e símbolos preenchidos em preto sólido contínuo; NUNCA transforme letras sólidas em contornos duplos ocos ou linhas vazadas.',
    'REGRA DE FIDELIDADE DE TEXTO: preserve de forma literal e exata cada palavra, sigla, pontuação e número/ano exatamente como na imagem original — é proibido alterar dígitos, inventar letras ou abreviar textos.',
    'Remova completamente fundos externos, texturas de tecido/bordado, degradês metálicos, brilhos 3D, reflexos e sombras projetadas, mantendo aros circulares fechados e simetria geométrica fiel.',
  ].join(' ');
}

interface GeminiInlineData {
  mimeType?: string;
  data?: string;
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        inlineData?: GeminiInlineData;
      }>;
    };
  }>;
  error?: {
    message?: string;
  };
}

/**
 * Chama a Gemini Image API REST oficial (`generateContent` com `responseModalities: ['TEXT', 'IMAGE']`).
 */
export async function generateWithGeminiImage(params: {
  apiKey: string;
  model: string;
  prompt: string;
  imageBase64: string;
  mimeType: string;
}): Promise<{ buffer: Buffer; mimeType: string }> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(params.model)}:generateContent`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': params.apiKey,
    },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [
            { text: params.prompt },
            {
              inlineData: {
                mimeType: params.mimeType,
                data: params.imageBase64,
              },
            },
          ],
        },
      ],
      generationConfig: {
        responseModalities: ['TEXT', 'IMAGE'],
      },
    }),
  });

  const data = (await res.json().catch(() => ({}))) as GeminiResponse;
  if (!res.ok) {
    throw new Error(data.error?.message ?? `Gemini API retornou HTTP ${res.status}.`);
  }

  const parts = data.candidates?.[0]?.content?.parts ?? [];
  const imagePart = parts.find((p) => p.inlineData?.data);
  if (!imagePart?.inlineData?.data) {
    throw new Error('A API Gemini não retornou uma imagem gerada.');
  }

  return {
    buffer: Buffer.from(imagePart.inlineData.data, 'base64'),
    mimeType: imagePart.inlineData.mimeType ?? 'image/png',
  };
}
