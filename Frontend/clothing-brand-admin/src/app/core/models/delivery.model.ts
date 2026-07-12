import { OrderItem, OrderItemDto } from './order.model';

// =====================================================
// Enums
// =====================================================

export enum DeliveryStatus {
  Assigned = 'Assigned',
  Accepted = 'Accepted',
  PickedUp = 'PickedUp',
  InTransit = 'InTransit',
  OutForDelivery = 'OutForDelivery',
  Delivered = 'Delivered',
  FailedAttempt = 'FailedAttempt',
  Returned = 'Returned'
}

export enum DeliveryPriority {
  Low = 'Low',
  Normal = 'Normal',
  High = 'High',
  Urgent = 'Urgent'
}

// =====================================================
// Assignment Interfaces
// =====================================================

export interface DeliveryAssignment {
  id: string;
  orderId: string;
  orderNumber: string;
  deliveryAgentId: string;
  deliveryAgentName: string;
  deliveryAgentPhone: string;
  assignedBy: string;
  assignedByName: string;
  status: DeliveryStatus;
  priority: DeliveryPriority;
  estimatedDeliveryDate?: Date;
  actualDeliveryDate?: Date;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;

  // Order details
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  shippingAddress: string;
  orderAmount: number;
  paymentStatus: string;
  paymentMethod: string;
  orderDate: Date;
  orderItems?: OrderItemDto[];
}

export interface CreateDeliveryAssignmentDto {
  orderId: string;
  deliveryAgentId: string;
  priority?: string;
  estimatedDeliveryDate?: string;
  notes?: string;
}

export interface ReassignDeliveryDto {
  newDeliveryAgentId: string;
  reason?: string;
}

// =====================================================
// Status Interfaces
// =====================================================

export interface UpdateDeliveryStatusDto {
  status: string;
  notes?: string;
  photoUrl?: string;
  latitude?: number;
  longitude?: number;
  recipientName?: string;
  failureReason?: string;
}

export interface DeliveryStatusHistory {
  id: string;
  deliveryAssignmentId: string;
  orderId: string;
  previousStatus?: string;
  newStatus: string;
  notes?: string;
  photoUrl?: string;
  latitude?: number;
  longitude?: number;
  recipientName?: string;
  failureReason?: string;
  createdAt: Date;
  createdBy: string;
  createdByName: string;
  timeAgo: string;
}

// =====================================================
// Dashboard Interfaces
// =====================================================

export interface DeliveryAgentDashboard {
  totalAssigned: number;
  pendingPickup: number;
  inTransit: number;
  outForDelivery: number;
  deliveredToday: number;
  failedToday: number;
  activeDeliveries: DeliveryAssignment[];
  completedToday: DeliveryAssignment[];

  // Earnings
  totalEarnings: number;
  pendingEarnings: number;
  todayEarnings: number;
  weekEarnings: number;
  monthEarnings: number;
}

export interface DeliveryAgent {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phoneNumber?: string;
  isActive: boolean;
  activeDeliveries: number;
  completedToday: number;
  totalDeliveries: number;
  createdAt: Date;
}

export interface CreateDeliveryAgentDto {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phoneNumber?: string;
}

export interface UpdateDeliveryAgentDto {
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  isActive?: boolean;
}

export interface DeliveryOverview {
  totalPendingAssignment: number;
  totalAssigned: number;
  totalInTransit: number;
  totalOutForDelivery: number;
  totalDeliveredToday: number;
  totalFailedToday: number;
  totalActiveAgents: number;
  availableAgents: DeliveryAgent[];
  recentAssignments: DeliveryAssignment[];
}

// =====================================================
// Other Interfaces
// =====================================================

export interface ProofOfDelivery {
  orderId: string;
  orderNumber: string;
  photoUrl?: string;
  recipientName?: string;
  recipientSignature?: string;
  notes?: string;
  deliveredAt: Date;
  deliveredByName: string;
  latitude?: number;
  longitude?: number;
}

export interface OrderReadyForAssignment {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  totalAmount: number;
  paymentStatus: string;
  paymentMethod: string;
  orderDate: Date;
  orderStatus: string;
  itemCount: number;
}

export interface OrderTracking {
  currentStatus?: string;
  agentName?: string;
  agentPhone?: string;
  estimatedDelivery?: Date;
  history: {
    newStatus: string;
    notes?: string;
    createdAt: Date;
    timeAgo: string;
  }[];
}

// =====================================================
// API Response Interfaces
// =====================================================

export interface DeliveryResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface DeliveryStatusesResponse {
  success: boolean;
  data: {
    allStatuses: string[];
    activeStatuses: string[];
    completedStatuses: string[];
    priorities: string[];
  };
}

// Helper functions
export const isActiveStatus = (status: string): boolean => {
  return ['Assigned', 'Accepted', 'PickedUp', 'InTransit', 'OutForDelivery'].includes(status);
};

export const isCompletedStatus = (status: string): boolean => {
  return ['Delivered', 'FailedAttempt', 'Returned'].includes(status);
};

export const getStatusColor = (status: string): string => {
  const colors: Record<string, string> = {
    Assigned: 'bg-blue-100 text-blue-800',
    Accepted: 'bg-indigo-100 text-indigo-800',
    PickedUp: 'bg-purple-100 text-purple-800',
    InTransit: 'bg-yellow-100 text-yellow-800',
    OutForDelivery: 'bg-orange-100 text-orange-800',
    Delivered: 'bg-green-100 text-green-800',
    FailedAttempt: 'bg-red-100 text-red-800',
    Returned: 'bg-gray-100 text-gray-800'
  };
  return colors[status] || 'bg-gray-100 text-gray-800';
};

export const getPriorityColor = (priority: string): string => {
  const colors: Record<string, string> = {
    Low: 'bg-gray-100 text-gray-600',
    Normal: 'bg-blue-100 text-blue-600',
    High: 'bg-orange-100 text-orange-600',
    Urgent: 'bg-red-100 text-red-600'
  };
  return colors[priority] || 'bg-gray-100 text-gray-600';
};

// =====================================================
// Earnings Interfaces
// =====================================================

export interface DeliveryEarningSetting {
  id: string;
  earningPerDelivery: number;
  earningPerKm: number;
  bonusForCOD: number;
  minimumEarning: number;
  maximumEarning: number;
  isActive: boolean;
  updatedAt: Date;
}

export interface UpdateEarningSettingDto {
  earningPerDelivery: number;
  earningPerKm: number;
  bonusForCOD: number;
  minimumEarning: number;
  maximumEarning: number;
}

export interface DeliveryEarning {
  id: string;
  deliveryAgentId: string;
  deliveryAgentName: string;
  deliveryAssignmentId: string;
  orderId: string;
  orderNumber: string;
  customerName?: string;
  baseEarning: number;
  bonusEarning: number;
  totalEarning: number;
  earningType: string;
  notes?: string;
  isPaid: boolean;
  paidAt?: Date;
  createdAt: Date;
}

export interface AgentEarningsSummary {
  totalEarnings: number;
  pendingEarnings: number;
  paidEarnings: number;
  todayEarnings: number;
  weekEarnings: number;
  monthEarnings: number;
  totalDeliveriesThisMonth: number;
  recentEarnings: DeliveryEarning[];
}

export interface AgentEarningsOverview {
  agentId: string;
  agentName: string;
  email: string;
  phoneNumber?: string;
  totalEarnings: number;
  pendingEarnings: number;
  paidEarnings: number;
  totalDeliveries: number;
  deliveriesThisMonth: number;

  // Payment details
  paymentMethod?: string;
  upiId?: string;
  bankAccountNumber?: string;
  bankIFSC?: string;
  bankName?: string;
  bankAccountHolderName?: string;
  walletProvider?: string;
  walletNumber?: string;
}

export interface MarkEarningsPaidDto {
  agentId: string;
  earningIds?: string[];
  amount?: number;
  notes?: string;
}

// =====================================================
// Earning Claims Interfaces
// =====================================================

export type ClaimStatus = 'Pending' | 'Approved' | 'Rejected' | 'Processing' | 'Paid' | 'Cancelled';

export interface EarningClaim {
  id: string;
  claimNumber: string;
  deliveryAgentId: string;
  agentName: string;
  agentEmail?: string;
  agentPhone?: string;
  claimAmount: number;
  status: ClaimStatus;

  // Request details
  requestedAt: Date;
  agentNotes?: string;

  // Approval details
  approvedAt?: Date;
  approvedByName?: string;
  approvalNotes?: string;
  rejectionReason?: string;

  // Payment details
  processedAt?: Date;
  processedByName?: string;
  paymentMethod?: string;
  transactionId?: string;
  paymentNotes?: string;

  // Agent payment info
  agentPaymentMethod?: string;
  agentUPIId?: string;
  agentBankAccount?: string;
  agentBankName?: string;
  agentBankIFSC?: string;

  createdAt: Date;
  earnings: DeliveryEarning[];
}

export interface CreateEarningClaimDto {
  earningIds?: string[];
  amount?: number;
  notes?: string;
}

export interface ProcessClaimDto {
  action: 'Approve' | 'Reject';
  notes?: string;
  rejectionReason?: string;
}

export interface ProcessPaymentDto {
  paymentMethod: string;
  transactionId?: string;
  notes?: string;
}

export interface ClaimStatusHistory {
  id: string;
  claimId: string;
  previousStatus?: string;
  newStatus: string;
  notes?: string;
  changedBy: string;
  changedByName: string;
  changedAt: Date;
}

export interface ClaimsOverview {
  totalPending: number;
  totalApproved: number;
  totalProcessing: number;
  totalPaidThisMonth: number;
  totalPendingAmount: number;
  totalApprovedAmount: number;
  totalPaidThisMonthAmount: number;
  recentClaims: EarningClaim[];
}

// =====================================================
// Agent Payment Details Interfaces
// =====================================================

export type PaymentMethodType = 'UPI' | 'Bank' | 'Wallet';

export interface AgentPaymentDetails {
  agentId: string;
  paymentMethod?: PaymentMethodType;
  upiId?: string;
  bankAccountNumber?: string;
  bankIFSC?: string;
  bankName?: string;
  bankAccountHolderName?: string;
  walletProvider?: string;
  walletNumber?: string;
}

export interface UpdateAgentPaymentDetailsDto {
  paymentMethod: PaymentMethodType;
  upiId?: string;
  bankAccountNumber?: string;
  bankIFSC?: string;
  bankName?: string;
  bankAccountHolderName?: string;
  walletProvider?: string;
  walletNumber?: string;
}

// Helper functions for claims
export const getClaimStatusColor = (status: ClaimStatus): string => {
  const colors: Record<ClaimStatus, string> = {
    Pending: 'bg-warning text-dark',
    Approved: 'bg-info text-white',
    Rejected: 'bg-danger text-white',
    Processing: 'bg-primary text-white',
    Paid: 'bg-success text-white',
    Cancelled: 'bg-secondary text-white'
  };
  return colors[status] || 'bg-secondary text-white';
};

export const getClaimStatusBadgeClass = (status: ClaimStatus): string => {
  const classes: Record<ClaimStatus, string> = {
    Pending: 'badge-warning',
    Approved: 'badge-info',
    Rejected: 'badge-danger',
    Processing: 'badge-primary',
    Paid: 'badge-success',
    Cancelled: 'badge-secondary'
  };
  return classes[status] || 'badge-secondary';
};
