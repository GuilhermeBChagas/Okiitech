export type OrderStatus = 'pending' | 'paid' | 'cutting' | 'shipped' | 'canceled';

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; badgeVariant: 'ok' | 'warn' | 'err' | 'kraft' | 'neutral' | 'info' }
> = {
  pending: { label: 'Aguardando Pagamento', badgeVariant: 'warn' },
  paid: { label: 'Pago (Na Fila)', badgeVariant: 'kraft' },
  cutting: { label: 'Em Corte a Laser', badgeVariant: 'info' },
  shipped: { label: 'Enviado', badgeVariant: 'ok' },
  canceled: { label: 'Cancelado', badgeVariant: 'err' },
};

export interface CustomerOrderItem {
  id: string;
  modelSlug: string;
  materialCode: string;
  widthCm: number;
  depthCm: number;
  heightCm: number;
  qty: number;
  unitPriceBrl: number;
}

export interface CustomerOrderSummary {
  id: number;
  status: OrderStatus;
  subtotalBrl: number;
  shippingCostBrl: number;
  discountBrl: number;
  totalBrl: number;
  paymentMethod: string | null;
  shippingService: string | null;
  trackingCode: string | null;
  createdAt: string;
  items: CustomerOrderItem[];
}
