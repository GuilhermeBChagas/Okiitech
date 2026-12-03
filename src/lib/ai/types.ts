import { z } from 'zod';
import { boxModelSlugSchema } from '@/lib/cad/types';

export type AiAction = 'studio_mockup' | 'clean_logo';
export type StudioMockupScene = 'rustic_table' | 'white_studio' | 'gift_kit';

export const STUDIO_MOCKUP_SCENES: Record<
  StudioMockupScene,
  { label: string; description: string }
> = {
  rustic_table: {
    label: 'Mesa Rústica',
    description: 'Luz natural quente sobre madeira artesanal e textura tátil.',
  },
  white_studio: {
    label: 'Estúdio Branco',
    description: 'Fundo infinito de catálogo e-commerce com sombra suave.',
  },
  gift_kit: {
    label: 'Kit Presente',
    description: 'Composição editorial com fita, papel seda e ambiente acolhedor.',
  },
};

const imageDataUrlSchema = z
  .string()
  .min(32, 'Imagem inválida.')
  .max(3_500_000, 'Imagem excede o tamanho máximo suportado (2,5 MB).')
  .refine(
    (v) => /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(v),
    'Formato de imagem inválido. Envie PNG, JPEG ou WEBP em base64.',
  );

export const studioMockupRequestSchema = z.object({
  imageDataUrl: imageDataUrlSchema,
  scene: z.enum(['rustic_table', 'white_studio', 'gift_kit']),
  modelSlug: boxModelSlugSchema,
  materialCode: z.string().min(1).max(60),
  widthCm: z.number().min(3).max(90),
  depthCm: z.number().min(3).max(90),
  heightCm: z.number().min(2).max(60),
  customizationHash: z.string().min(1).max(128),
  turnstileToken: z.string().optional(),
});

export type StudioMockupRequestInput = z.infer<typeof studioMockupRequestSchema>;

export const cleanLogoRequestSchema = z.object({
  imageDataUrl: imageDataUrlSchema,
  turnstileToken: z.string().optional(),
});

export type CleanLogoRequestInput = z.infer<typeof cleanLogoRequestSchema>;

export interface AiStatusSummary {
  authenticated: boolean;
  dailyLimit: number;
  usedToday: number;
  remainingCredits: number;
  isBudgetExhausted: boolean;
  providerMode: 'gemini' | 'simulator';
  turnstileSiteKey: string | null;
}
