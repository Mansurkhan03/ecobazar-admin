interface OrderBase {
  id: number;
  number: string;
  status: string;
  payment: string;
  paymentStatus: string;
  total: number;
  currency: string;
  promoCode: string | null;
  discountAmount: number;
  subtotalBeforeDiscount: number;
  trackingUrl: string;
  orderUrl: string;
  carrier: string | null;
  trackingNumber: string | null;
  shippedAt: number | null;
}
export interface OrderLine {
  name: string;
  quantity: number;
  variantLabel: string | null;
}
export interface OrderDetail extends OrderBase {
  reference: string;
  version: number;
  address: string;
  deliveryZoneId: number | null;
  deliveryFee: number;
  deliveryMethod: string;
  placed: number;
  allowedTransitions: string[];
  items: (OrderLine & {
    id: number;
    unitPrice: number;
    lineTotal: number;
    sku: string;
    amount: number;
    variantId: number;
    orderItem: number;
  })[];
  paymentUrl?: string | null;
  paymentTestMode?: boolean;
}
