import type { LocalCartItem } from '@/features/storefront/lib/local-cart';
import type {
  FlatPackDimensions,
  ShippingAddress,
  ShippingQuoteOption,
} from '@/lib/shipping/types';
import type { OrderPaymentView } from '../types';

function mapCartItemsPayload(items: readonly LocalCartItem[]) {
  return items.map((item) => ({
    modelSlug: item.modelSlug,
    materialCode: item.materialCode,
    widthCm: item.widthCm,
    depthCm: item.depthCm,
    heightCm: item.heightCm,
    lidStyle: item.lidStyle,
    qty: item.qty,
    customization: item.customization,
    thumbnailDataUrl: item.thumbnailDataUrl,
  }));
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error ?? `Erro HTTP ${res.status}`);
  }
  return data;
}

export async function quoteCartShipping(
  zipCode: string,
  items: readonly LocalCartItem[],
): Promise<{
  provider: 'simulator' | 'melhor-envio';
  packageInfo: FlatPackDimensions;
  subtotalBrl: number;
  options: ShippingQuoteOption[];
}> {
  const res = await fetch('/api/shipping', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      zipCode,
      items: mapCartItemsPayload(items),
    }),
  });
  return parseJsonOrThrow(res);
}

export async function submitCheckoutOrder(params: {
  items: readonly LocalCartItem[];
  shippingAddress: ShippingAddress;
  shippingOptionId: string;
  paymentMethod: 'pix' | 'credit_card';
  termsAccepted: boolean;
}): Promise<{
  orderId: number;
  totalBrl: number;
}> {
  const res = await fetch('/api/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      items: mapCartItemsPayload(params.items),
      shippingAddress: params.shippingAddress,
      shippingOptionId: params.shippingOptionId,
      paymentMethod: params.paymentMethod,
      termsAccepted: params.termsAccepted,
    }),
  });
  return parseJsonOrThrow(res);
}

export async function fetchOrderPaymentView(orderId: number): Promise<OrderPaymentView> {
  const res = await fetch(`/api/checkout/orders/${orderId}`, { cache: 'no-store' });
  return parseJsonOrThrow(res);
}

export async function simulatePaymentWebhook(params: {
  orderId: number;
  status: 'approved' | 'rejected';
}): Promise<{
  ok: true;
  idempotent: boolean;
  orderId: number;
  dxfGeneratedCount: number;
  dxfErrors: string[];
}> {
  const res = await fetch('/api/checkout/simulate-webhook', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseJsonOrThrow(res);
}
