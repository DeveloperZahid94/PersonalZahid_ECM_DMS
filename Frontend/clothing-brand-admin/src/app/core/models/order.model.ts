import { PaymentProof } from './payment-gateway.model';

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName?: string;
  customerEmail?: string;
  status: OrderStatus;
  subtotal: number;
  taxAmount: number;
  shippingAmount: number;
  discountAmount: number;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: PaymentStatus;
  shippingAddress: Address;
  billingAddress?: Address;
  notes?: string;
  items: OrderItem[];
  createdAt: Date;
  updatedAt?: Date;
}

export interface OrderDto {
  id: string;
  orderNumber: string;
  userId: string;
  customerName?: string;
  customerEmail?: string;
  isGuest?: boolean;
  /** Online (the website) or Store (billed at the counter). */
  source?: 'Online' | 'Store';
  status: string;
  subtotal: number;
  taxAmount: number;
  shippingAmount: number;
  discountAmount: number;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: string;
  shippingAddress: AddressDto;
  billingAddress?: AddressDto;
  notes?: string;
  items: OrderItemDto[];
  createdAt: string;
  updatedAt?: string;
  // Status timestamps
  confirmedAt?: string;
  processingAt?: string;
  shippedAt?: string;
  deliveredAt?: string;
  cancelledAt?: string;
  // Delivery fields (optional)
  deliveryStatus?: string;
  deliveryAgentId?: string;
  deliveryAgentName?: string;
  assignedAt?: string;
  actualDeliveredAt?: string;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  productName: string;
  productSku: string;
  productImage?: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  size?: string;
  color?: string;
}

export interface OrderItemDto {
  id: string;
  orderId: string;
  productId: string;
  productName: string;
  productSku: string;
  productImage?: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  size?: string;
  color?: string;
}

export interface Address {
  id?: string;
  userId?: string;
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault?: boolean;
}

export interface AddressDto {
  id?: string;
  userId?: string;
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault?: boolean;
}

export interface OrderUpdateStatusDto {
  OrderStatus: string;
  AdminNotes?: string;
}

export interface OrderListResponse {
  success: boolean;
  data: {
    orders: OrderDto[];
    totalCount: number;
  };
  message?: string;
}

export interface OrderResponse {
  success: boolean;
  data: OrderDto;
  message?: string;
}

export enum OrderStatus {
  Pending = 'Pending',
  Confirmed = 'Confirmed',
  Processing = 'Processing',
  Shipped = 'Shipped',
  Delivered = 'Delivered',
  Cancelled = 'Cancelled',
  Refunded = 'Refunded'
}

export enum PaymentStatus {
  Pending = 'Pending',
  Paid = 'Paid',
  Failed = 'Failed',
  Refunded = 'Refunded',
  PartiallyRefunded = 'Partially Refunded'
}

// Checkout DTOs
export interface CheckoutRequest {
  userId?: string;
  paymentMethod: string;
  shippingAddress: CheckoutAddress;
  billingAddress?: CheckoutAddress;
  customerNotes?: string;
  items: CheckoutItem[];
  paymentId?: string;
  paymentProof?: PaymentProof;
  // Optional promo code applied at checkout. Server re-validates and computes
  // the discount; the discount is then persisted on the order row.
  promoCode?: string;
  isGuestCheckout?: boolean;
  guestEmail?: string;
  guestPhone?: string;
}

// Guest Checkout DTOs
export interface GuestCheckoutRequest {
  paymentMethod: string;
  shippingAddress: CheckoutAddress;
  billingAddress?: CheckoutAddress;
  customerNotes?: string;
  items: CheckoutItem[];
  paymentId?: string;
  paymentProof?: PaymentProof;
  promoCode?: string;
  guestEmail: string;
  guestPhone: string;
}

export interface GuestOrderLookup {
  email?: string | null;
  orderNumber?: string | null;
}

export interface CheckoutAddress {
  fullName: string;
  phoneNumber: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface CheckoutItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  size?: string;
  color?: string;
  productImage?: string;
}

export interface CheckoutResponse {
  success: boolean;
  message: string;
  data?: {
    orderId: string;
    orderNumber: string;
  };
}
