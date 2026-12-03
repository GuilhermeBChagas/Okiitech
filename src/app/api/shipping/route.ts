import { type NextRequest, NextResponse } from 'next/server';
import { recalculateCartItemsOnServer } from '@/features/checkout/services/checkout-server';
import { shippingQuoteRequestSchema } from '@/features/checkout/types';
import { quoteShippingOptions } from '@/lib/shipping';

/**
 * Cotação de frete desmontado (*flat-pack*) recalculando peso e dimensões no servidor.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = shippingQuoteRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Dados de frete inválidos.' },
        { status: 400 },
      );
    }

    const { packageInfo, subtotalBrl } = await recalculateCartItemsOnServer(parsed.data.items);
    const { provider, options } = await quoteShippingOptions({
      destinationZipCode: parsed.data.zipCode,
      packageInfo,
    });

    return NextResponse.json({
      provider,
      packageInfo,
      subtotalBrl,
      options,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Falha ao cotar frete.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
