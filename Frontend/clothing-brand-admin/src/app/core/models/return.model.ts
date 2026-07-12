// Product return requests

export type ReturnStatus =
  | 'Requested'
  | 'Approved'
  | 'Rejected'
  | 'PickupScheduled'
  | 'PickedUp'
  | 'Received'
  | 'Refunded'
  | 'Cancelled';

export interface ReturnRequestItem {
  id: string;
  orderItemId: string;
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  reason?: string;
}

export interface ReturnRequest {
  id: string;
  returnNumber: string;
  orderId: string;
  orderNumber: string;
  customerId: string;
  customerName?: string;
  customerEmail?: string;
  status: ReturnStatus;
  reason?: string;
  adminNotes?: string;
  refundAmount: number;
  pickupScheduledDate?: string;
  processedAt?: string;
  createdAt: string;
  updatedAt: string;
  items: ReturnRequestItem[];
}

// What the customer submits.
export interface ReturnCreateItem {
  orderItemId: string;
  quantity: number;
  reason?: string;
}

export interface ReturnCreateRequest {
  orderId: string;
  reason?: string;
  items: ReturnCreateItem[];
}

// Admin status change.
export interface ReturnStatusUpdate {
  status: 'Approved' | 'Rejected' | 'PickupScheduled' | 'PickedUp' | 'Received' | 'Refunded';
  adminNotes?: string;
  pickupDate?: string;   // required when status === 'PickupScheduled'
}

// Eligibility (drives the "Request Return" button on an order).
export interface ReturnEligibleItem {
  orderItemId: string;
  productId: string;
  productName: string;
  productImage?: string;
  size?: string;
  color?: string;
  unitPrice: number;
  orderedQuantity: number;
  alreadyReturnedQuantity: number;
  returnableQuantity: number;
}

export interface ReturnEligibility {
  isEligible: boolean;
  reason?: string;
  returnWindowDays: number;
  windowEndsAt?: string;
  hasExistingRequest: boolean;
  items: ReturnEligibleItem[];
}
