import { z } from 'zod';
import { orderItemCustomizationSchema } from '@/features/admin/types';
import { boxModelSlugSchema, lidStyleSchema } from '@/lib/cad/types';
import { cepSchema, shippingAddressSchema } from '@/lib/shipping/types';

export const LEGAL_TERMS_TEXT =
  'Confirmo que revisei as medidas externas, a ortografia da gravação e a prévia 3D. Estou ciente de que, por ser um produto personalizado sob medida a laser, não aceita troca por erro de digitação ou medidas.';

export const checkoutItemInputSchema = z.object({
  modelSlug: boxModelSlugSchema,
  materialCode: z.string().min(1),
  widthCm: z.number().min(3).max(90),
  depthCm: z.number().min(3).max(90),
  heightCm: z.number().min(2).max(60),
  lidStyle: lidStyleSchema.default('flat'),
  qty: z.number().int().min(1).max(10000),
  customization: orderItemCustomizationSchema,
  thumbnailDataUrl: z.string().max(350_000).nullable().optional(),
});

export type CheckoutItemInput = z.infer<typeof checkoutItemInputSchema>;

export const shippingQuoteRequestSchema = z.object({
  zipCode: cepSchema,
  items: z.array(checkoutItemInputSchema).min(1, 'A sacola está vazia.').max(10),
});

export const checkoutRequestSchema = z.object({
  items: z.array(checkoutItemInputSchema).min(1, 'A sacola está vazia.').max(10),
  shippingAddress: shippingAddressSchema,
  shippingOptionId: z.string().trim().min(1, 'Selecione uma opção de frete.'),
  paymentMethod: z.enum(['pix', 'credit_card']),
  termsAccepted: z.literal(true, {
    errorMap: () => ({
      message: 'É obrigatório confirmar a revisão de medidas, ortografia e prévia 3D.',
    }),
  }),
});

export type CheckoutRequestInput = z.infer<typeof checkoutRequestSchema>;

export interface OrderPaymentView {
  id: number;
  status: 'pending' | 'paid' | 'cutting' | 'shipped' | 'canceled';
  subtotalBrl: number;
  shippingCostBrl: number;
  discountBrl: number;
  totalBrl: number;
  paymentMethod: 'pix' | 'credit_card' | null;
  paymentProvider: string;
  shippingService: string | null;
  pixCopyPaste: string | null;
  checkoutUrl: string | null;
  expiresAt: string | null;
  createdAt: string;
  paidAt: string | null;
  itemsCount: number;
}
