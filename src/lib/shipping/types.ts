import { z } from 'zod';

/**
 * Normaliza e valida CEP brasileiro (aceita `01310-100` ou `01310100`).
 */
export const cepSchema = z
  .string()
  .transform((val) => val.replace(/\D/g, ''))
  .refine((digits) => digits.length === 8, 'CEP deve conter exatamente 8 dígitos.');

export const shippingAddressSchema = z.object({
  recipientName: z.string().trim().min(2, 'Informe o nome do destinatário.').max(120),
  zipCode: cepSchema,
  street: z.string().trim().min(2, 'Informe a rua/avenida.').max(160),
  number: z.string().trim().min(1, 'Informe o número.').max(20),
  complement: z.string().trim().max(80).optional().default(''),
  neighborhood: z.string().trim().min(2, 'Informe o bairro.').max(100),
  city: z.string().trim().min(2, 'Informe a cidade.').max(100),
  state: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, 'UF deve ter 2 letras (ex: SP).'),
});

export type ShippingAddress = z.infer<typeof shippingAddressSchema>;

export interface FlatPackDimensions {
  widthCm: number;
  lengthCm: number;
  heightCm: number;
  weightKg: number;
}

export interface ShippingQuoteOption {
  id: string;
  serviceName: string;
  carrier: string;
  priceBrl: number;
  deliveryDays: number;
  provider: 'simulator' | 'melhor-envio';
}

export interface ShippingQuoteInput {
  originZipCode: string;
  destinationZipCode: string;
  packageInfo: FlatPackDimensions;
}
