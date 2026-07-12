import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import {
  DeliveryAssignment,
  DeliveryAgent,
  DeliveryAgentDashboard,
  DeliveryOverview,
  DeliveryStatusHistory,
  ProofOfDelivery,
  OrderReadyForAssignment,
  OrderTracking,
  CreateDeliveryAssignmentDto,
  ReassignDeliveryDto,
  UpdateDeliveryStatusDto,
  CreateDeliveryAgentDto,
  UpdateDeliveryAgentDto,
  DeliveryResponse,
  DeliveryStatusesResponse,
  DeliveryEarningSetting,
  UpdateEarningSettingDto,
  DeliveryEarning,
  AgentEarningsSummary,
  AgentEarningsOverview,
  MarkEarningsPaidDto,
  EarningClaim,
  CreateEarningClaimDto,
  ProcessClaimDto,
  ProcessPaymentDto,
  ClaimStatusHistory,
  ClaimsOverview,
  AgentPaymentDetails,
  UpdateAgentPaymentDetailsDto
} from '../models/delivery.model';

@Injectable({
  providedIn: 'root'
})
export class DeliveryService {
  private endpoint = 'delivery';

  constructor(private api: ApiService) {}

  // =====================================================
  // DELIVERY AGENT ENDPOINTS
  // =====================================================

  /**
   * Get delivery agent's dashboard with stats and active deliveries
   */
  getAgentDashboard(): Observable<DeliveryResponse<DeliveryAgentDashboard>> {
    return this.api.get<DeliveryResponse<DeliveryAgentDashboard>>(`${this.endpoint}/agent/dashboard`);
  }

  /**
   * Get agent's assigned deliveries
   */
  getMyAssignments(status?: string): Observable<DeliveryResponse<DeliveryAssignment[]>> {
    const params = status ? `?status=${status}` : '';
    return this.api.get<DeliveryResponse<DeliveryAssignment[]>>(`${this.endpoint}/agent/assignments${params}`);
  }

  /**
   * Get single assignment details
   */
  getAssignmentDetails(id: string): Observable<DeliveryResponse<DeliveryAssignment>> {
    return this.api.get<DeliveryResponse<DeliveryAssignment>>(`${this.endpoint}/agent/assignments/${id}`);
  }

  /**
   * Update delivery status
   */
  updateDeliveryStatus(id: string, dto: UpdateDeliveryStatusDto): Observable<DeliveryResponse<void>> {
    return this.api.put<DeliveryResponse<void>>(`${this.endpoint}/agent/assignments/${id}/status`, dto);
  }

  /**
   * Get status history for an assignment
   */
  getAssignmentHistory(id: string): Observable<DeliveryResponse<DeliveryStatusHistory[]>> {
    return this.api.get<DeliveryResponse<DeliveryStatusHistory[]>>(`${this.endpoint}/agent/assignments/${id}/history`);
  }

  // =====================================================
  // ADMIN ENDPOINTS
  // =====================================================

  /**
   * Get delivery overview for admin dashboard
   */
  getDeliveryOverview(): Observable<DeliveryResponse<DeliveryOverview>> {
    return this.api.get<DeliveryResponse<DeliveryOverview>>(`${this.endpoint}/admin/overview`);
  }

  /**
   * Get all delivery assignments
   */
  getAllAssignments(status?: string): Observable<DeliveryResponse<DeliveryAssignment[]>> {
    const params = status ? `?status=${status}` : '';
    return this.api.get<DeliveryResponse<DeliveryAssignment[]>>(`${this.endpoint}/admin/assignments${params}`);
  }

  /**
   * Get single assignment details (admin)
   */
  getAssignmentDetailsAdmin(id: string): Observable<DeliveryResponse<DeliveryAssignment>> {
    return this.api.get<DeliveryResponse<DeliveryAssignment>>(`${this.endpoint}/admin/assignments/${id}`);
  }

  /**
   * Get orders ready for delivery assignment
   */
  getOrdersReadyForAssignment(): Observable<DeliveryResponse<OrderReadyForAssignment[]>> {
    return this.api.get<DeliveryResponse<OrderReadyForAssignment[]>>(`${this.endpoint}/admin/orders/ready-for-assignment`);
  }

  /**
   * Create delivery assignment
   */
  createAssignment(dto: CreateDeliveryAssignmentDto): Observable<DeliveryResponse<{ id: string }>> {
    return this.api.post<DeliveryResponse<{ id: string }>>(`${this.endpoint}/admin/assignments`, dto);
  }

  /**
   * Reassign delivery to different agent
   */
  reassignDelivery(id: string, dto: ReassignDeliveryDto): Observable<DeliveryResponse<void>> {
    return this.api.put<DeliveryResponse<void>>(`${this.endpoint}/admin/assignments/${id}/reassign`, dto);
  }

  /**
   * Cancel delivery assignment
   */
  cancelAssignment(id: string, reason?: string): Observable<DeliveryResponse<void>> {
    const params = reason ? `?reason=${encodeURIComponent(reason)}` : '';
    return this.api.delete<DeliveryResponse<void>>(`${this.endpoint}/admin/assignments/${id}${params}`);
  }

  /**
   * Get all delivery agents
   */
  getDeliveryAgents(): Observable<DeliveryResponse<DeliveryAgent[]>> {
    return this.api.get<DeliveryResponse<DeliveryAgent[]>>(`${this.endpoint}/admin/agents`);
  }

  /**
   * Get available delivery agents (not overloaded)
   */
  getAvailableAgents(): Observable<DeliveryResponse<DeliveryAgent[]>> {
    return this.api.get<DeliveryResponse<DeliveryAgent[]>>(`${this.endpoint}/admin/agents/available`);
  }

  /**
   * Get delivery agent by ID
   */
  getDeliveryAgent(id: string): Observable<DeliveryResponse<DeliveryAgent>> {
    return this.api.get<DeliveryResponse<DeliveryAgent>>(`${this.endpoint}/admin/agents/${id}`);
  }

  /**
   * Create a new delivery agent
   */
  createDeliveryAgent(dto: CreateDeliveryAgentDto): Observable<DeliveryResponse<{ id: string }>> {
    return this.api.post<DeliveryResponse<{ id: string }>>(`${this.endpoint}/admin/agents`, dto);
  }

  /**
   * Update delivery agent details
   */
  updateDeliveryAgent(id: string, dto: UpdateDeliveryAgentDto): Observable<DeliveryResponse<void>> {
    return this.api.put<DeliveryResponse<void>>(`${this.endpoint}/admin/agents/${id}`, dto);
  }

  /**
   * Deactivate a delivery agent
   */
  deactivateDeliveryAgent(id: string): Observable<DeliveryResponse<void>> {
    return this.api.delete<DeliveryResponse<void>>(`${this.endpoint}/admin/agents/${id}`);
  }

  /**
   * Get proof of delivery for an order
   */
  getProofOfDelivery(orderId: string): Observable<DeliveryResponse<ProofOfDelivery>> {
    return this.api.get<DeliveryResponse<ProofOfDelivery>>(`${this.endpoint}/admin/orders/${orderId}/proof`);
  }

  /**
   * Get delivery history for an order (admin view)
   */
  getOrderDeliveryHistory(orderId: string): Observable<DeliveryResponse<DeliveryStatusHistory[]>> {
    return this.api.get<DeliveryResponse<DeliveryStatusHistory[]>>(`${this.endpoint}/admin/orders/${orderId}/history`);
  }

  /**
   * Get status history for an assignment (admin view)
   */
  getAssignmentHistoryAdmin(id: string): Observable<DeliveryResponse<DeliveryStatusHistory[]>> {
    return this.api.get<DeliveryResponse<DeliveryStatusHistory[]>>(`${this.endpoint}/admin/assignments/${id}/history`);
  }

  // =====================================================
  // PUBLIC ENDPOINTS
  // =====================================================

  /**
   * Get delivery tracking for an order (public endpoint for customers)
   */
  getOrderTracking(orderId: string): Observable<DeliveryResponse<OrderTracking>> {
    return this.api.get<DeliveryResponse<OrderTracking>>(`${this.endpoint}/orders/${orderId}/tracking`);
  }

  /**
   * Get available delivery statuses (for dropdowns)
   */
  getDeliveryStatuses(): Observable<DeliveryStatusesResponse> {
    return this.api.get<DeliveryStatusesResponse>(`${this.endpoint}/statuses`);
  }

  // =====================================================
  // EARNINGS ENDPOINTS - ADMIN
  // =====================================================

  /**
   * Get earning settings
   */
  getEarningSettings(): Observable<DeliveryResponse<DeliveryEarningSetting>> {
    return this.api.get<DeliveryResponse<DeliveryEarningSetting>>(`${this.endpoint}/admin/earnings/settings`);
  }

  /**
   * Update earning settings
   */
  updateEarningSettings(dto: UpdateEarningSettingDto): Observable<DeliveryResponse<void>> {
    return this.api.put<DeliveryResponse<void>>(`${this.endpoint}/admin/earnings/settings`, dto);
  }

  /**
   * Get all agents' earnings overview
   */
  getAllAgentsEarnings(): Observable<DeliveryResponse<AgentEarningsOverview[]>> {
    return this.api.get<DeliveryResponse<AgentEarningsOverview[]>>(`${this.endpoint}/admin/earnings/agents`);
  }

  /**
   * Get specific agent's earnings history (admin)
   */
  getAgentEarningsHistory(agentId: string, fromDate?: string, toDate?: string): Observable<DeliveryResponse<DeliveryEarning[]>> {
    let params = '';
    const queryParams: string[] = [];
    if (fromDate) queryParams.push(`fromDate=${fromDate}`);
    if (toDate) queryParams.push(`toDate=${toDate}`);
    if (queryParams.length) params = `?${queryParams.join('&')}`;
    return this.api.get<DeliveryResponse<DeliveryEarning[]>>(`${this.endpoint}/admin/earnings/agents/${agentId}${params}`);
  }

  /**
   * Mark earnings as paid
   */
  markEarningsAsPaid(dto: MarkEarningsPaidDto): Observable<DeliveryResponse<void>> {
    return this.api.post<DeliveryResponse<void>>(`${this.endpoint}/admin/earnings/pay`, dto);
  }

  // =====================================================
  // EARNINGS ENDPOINTS - AGENT
  // =====================================================

  /**
   * Get agent's own earnings summary
   */
  getMyEarningsSummary(): Observable<DeliveryResponse<AgentEarningsSummary>> {
    return this.api.get<DeliveryResponse<AgentEarningsSummary>>(`${this.endpoint}/agent/earnings`);
  }

  /**
   * Get agent's own earnings history
   */
  getMyEarningsHistory(fromDate?: string, toDate?: string): Observable<DeliveryResponse<DeliveryEarning[]>> {
    let params = '';
    const queryParams: string[] = [];
    if (fromDate) queryParams.push(`fromDate=${fromDate}`);
    if (toDate) queryParams.push(`toDate=${toDate}`);
    if (queryParams.length) params = `?${queryParams.join('&')}`;
    return this.api.get<DeliveryResponse<DeliveryEarning[]>>(`${this.endpoint}/agent/earnings/history${params}`);
  }

  // =====================================================
  // CLAIMS ENDPOINTS - AGENT
  // =====================================================

  /**
   * Get agent's unclaimed earnings
   */
  getMyUnclaimedEarnings(): Observable<DeliveryResponse<DeliveryEarning[]>> {
    return this.api.get<DeliveryResponse<DeliveryEarning[]>>(`${this.endpoint}/agent/earnings/unclaimed`);
  }

  /**
   * Get agent's claims
   */
  getMyClaims(): Observable<DeliveryResponse<EarningClaim[]>> {
    return this.api.get<DeliveryResponse<EarningClaim[]>>(`${this.endpoint}/agent/claims`);
  }

  /**
   * Create a new earning claim
   */
  createClaim(dto: CreateEarningClaimDto): Observable<DeliveryResponse<{ claimId: string }>> {
    return this.api.post<DeliveryResponse<{ claimId: string }>>(`${this.endpoint}/agent/claims`, dto);
  }

  /**
   * Cancel a pending claim
   */
  cancelClaim(claimId: string): Observable<DeliveryResponse<void>> {
    return this.api.post<DeliveryResponse<void>>(`${this.endpoint}/agent/claims/${claimId}/cancel`, {});
  }

  /**
   * Get agent's payment details
   */
  getMyPaymentDetails(): Observable<DeliveryResponse<AgentPaymentDetails>> {
    return this.api.get<DeliveryResponse<AgentPaymentDetails>>(`${this.endpoint}/agent/payment-details`);
  }

  /**
   * Update agent's payment details
   */
  updateMyPaymentDetails(dto: UpdateAgentPaymentDetailsDto): Observable<DeliveryResponse<void>> {
    return this.api.put<DeliveryResponse<void>>(`${this.endpoint}/agent/payment-details`, dto);
  }

  // =====================================================
  // CLAIMS ENDPOINTS - ADMIN
  // =====================================================

  /**
   * Get claims overview
   */
  getClaimsOverview(): Observable<DeliveryResponse<ClaimsOverview>> {
    return this.api.get<DeliveryResponse<ClaimsOverview>>(`${this.endpoint}/admin/claims/overview`);
  }

  /**
   * Get all claims with optional status filter
   */
  getAllClaims(status?: string): Observable<DeliveryResponse<EarningClaim[]>> {
    const params = status ? `?status=${status}` : '';
    return this.api.get<DeliveryResponse<EarningClaim[]>>(`${this.endpoint}/admin/claims${params}`);
  }

  /**
   * Get claim details
   */
  getClaimDetails(claimId: string): Observable<DeliveryResponse<EarningClaim>> {
    return this.api.get<DeliveryResponse<EarningClaim>>(`${this.endpoint}/admin/claims/${claimId}`);
  }

  /**
   * Get claim history
   */
  getClaimHistory(claimId: string): Observable<DeliveryResponse<ClaimStatusHistory[]>> {
    return this.api.get<DeliveryResponse<ClaimStatusHistory[]>>(`${this.endpoint}/admin/claims/${claimId}/history`);
  }

  /**
   * Approve or reject a claim
   */
  processClaim(claimId: string, dto: ProcessClaimDto): Observable<DeliveryResponse<void>> {
    return this.api.post<DeliveryResponse<void>>(`${this.endpoint}/admin/claims/${claimId}/process`, dto);
  }

  // =====================================================
  // CLAIMS ENDPOINTS - ACCOUNTS
  // =====================================================

  /**
   * Start processing a claim payment
   */
  startProcessingClaim(claimId: string): Observable<DeliveryResponse<void>> {
    return this.api.post<DeliveryResponse<void>>(`${this.endpoint}/accounts/claims/${claimId}/start-processing`, {});
  }

  /**
   * Complete payment for a claim
   */
  completePayment(claimId: string, dto: ProcessPaymentDto): Observable<DeliveryResponse<void>> {
    return this.api.post<DeliveryResponse<void>>(`${this.endpoint}/accounts/claims/${claimId}/complete-payment`, dto);
  }

  /**
   * Get agent's payment details (for accounts)
   */
  getAgentPaymentDetails(agentId: string): Observable<DeliveryResponse<AgentPaymentDetails>> {
    return this.api.get<DeliveryResponse<AgentPaymentDetails>>(`${this.endpoint}/accounts/agents/${agentId}/payment-details`);
  }
}
