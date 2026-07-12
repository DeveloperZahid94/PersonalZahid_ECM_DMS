namespace ClothingBrand.API.DTO
{
    // =====================================================
    // Assignment DTOs
    // =====================================================

    /// <summary>
    /// Full delivery assignment with order and customer details
    /// </summary>
    public class DeliveryAssignmentDto
    {
        public Guid Id { get; set; }
        public Guid OrderId { get; set; }
        public string OrderNumber { get; set; } = string.Empty;
        public Guid DeliveryAgentId { get; set; }
        public string DeliveryAgentName { get; set; } = string.Empty;
        public string DeliveryAgentPhone { get; set; } = string.Empty;
        public Guid AssignedBy { get; set; }
        public string AssignedByName { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty;
        public string Priority { get; set; } = string.Empty;
        public DateTime? EstimatedDeliveryDate { get; set; }
        public DateTime? ActualDeliveryDate { get; set; }
        public string? Notes { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }

        // Order details
        public string CustomerName { get; set; } = string.Empty;
        public string CustomerPhone { get; set; } = string.Empty;
        public string CustomerEmail { get; set; } = string.Empty;
        public string ShippingAddress { get; set; } = string.Empty;
        public decimal OrderAmount { get; set; }
        public string PaymentStatus { get; set; } = string.Empty;
        public string PaymentMethod { get; set; } = string.Empty;
        public DateTime OrderDate { get; set; }
        public List<OrderItemDto>? OrderItems { get; set; }
    }

    /// <summary>
    /// Request to create a new delivery assignment
    /// </summary>
    public class CreateDeliveryAssignmentDto
    {
        public Guid OrderId { get; set; }
        public Guid DeliveryAgentId { get; set; }
        public string Priority { get; set; } = "Normal";
        public DateTime? EstimatedDeliveryDate { get; set; }
        public string? Notes { get; set; }
    }

    /// <summary>
    /// Request to reassign delivery to a different agent
    /// </summary>
    public class ReassignDeliveryDto
    {
        public Guid NewDeliveryAgentId { get; set; }
        public string? Reason { get; set; }
    }

    // =====================================================
    // Status Update DTOs
    // =====================================================

    /// <summary>
    /// Request to update delivery status
    /// </summary>
    public class UpdateDeliveryStatusDto
    {
        public string Status { get; set; } = string.Empty;
        public string? Notes { get; set; }
        public string? PhotoUrl { get; set; }
        public decimal? Latitude { get; set; }
        public decimal? Longitude { get; set; }
        public string? RecipientName { get; set; }
        public string? FailureReason { get; set; }
    }

    /// <summary>
    /// Status history record with agent details
    /// </summary>
    public class DeliveryStatusHistoryDto
    {
        public Guid Id { get; set; }
        public Guid DeliveryAssignmentId { get; set; }
        public Guid OrderId { get; set; }
        public string? PreviousStatus { get; set; }
        public string NewStatus { get; set; } = string.Empty;
        public string? Notes { get; set; }
        public string? PhotoUrl { get; set; }
        public decimal? Latitude { get; set; }
        public decimal? Longitude { get; set; }
        public string? RecipientName { get; set; }
        public string? FailureReason { get; set; }
        public DateTime CreatedAt { get; set; }
        public Guid CreatedBy { get; set; }
        public string CreatedByName { get; set; } = string.Empty;
        public string TimeAgo { get; set; } = string.Empty;
    }

    // =====================================================
    // Agent Dashboard DTOs
    // =====================================================

    /// <summary>
    /// Delivery agent's dashboard data
    /// </summary>
    public class DeliveryAgentDashboardDto
    {
        public int TotalAssigned { get; set; }
        public int PendingPickup { get; set; }
        public int InTransit { get; set; }
        public int OutForDelivery { get; set; }
        public int DeliveredToday { get; set; }
        public int FailedToday { get; set; }
        public List<DeliveryAssignmentDto> ActiveDeliveries { get; set; } = new();
        public List<DeliveryAssignmentDto> CompletedToday { get; set; } = new();

        // Earnings Summary
        public decimal TotalEarnings { get; set; }
        public decimal PendingEarnings { get; set; }
        public decimal TodayEarnings { get; set; }
        public decimal WeekEarnings { get; set; }
        public decimal MonthEarnings { get; set; }
    }

    /// <summary>
    /// Delivery agent listing with stats
    /// </summary>
    public class DeliveryAgentDto
    {
        public Guid Id { get; set; }
        public string FirstName { get; set; } = string.Empty;
        public string LastName { get; set; } = string.Empty;
        public string FullName => $"{FirstName} {LastName}".Trim();
        public string Email { get; set; } = string.Empty;
        public string? PhoneNumber { get; set; }
        public bool IsActive { get; set; }
        public int ActiveDeliveries { get; set; }
        public int CompletedToday { get; set; }
        public int TotalDeliveries { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    /// <summary>
    /// Request to create a new delivery agent
    /// </summary>
    public class CreateDeliveryAgentDto
    {
        public string Email { get; set; } = string.Empty;
        public string Password { get; set; } = string.Empty;
        public string FirstName { get; set; } = string.Empty;
        public string LastName { get; set; } = string.Empty;
        public string? PhoneNumber { get; set; }
    }

    /// <summary>
    /// Request to update delivery agent details
    /// </summary>
    public class UpdateDeliveryAgentDto
    {
        public string? FirstName { get; set; }
        public string? LastName { get; set; }
        public string? PhoneNumber { get; set; }
        public bool? IsActive { get; set; }
    }

    // =====================================================
    // Admin Dashboard DTOs
    // =====================================================

    /// <summary>
    /// Admin delivery overview statistics
    /// </summary>
    public class DeliveryOverviewDto
    {
        public int TotalPendingAssignment { get; set; }
        public int TotalAssigned { get; set; }
        public int TotalInTransit { get; set; }
        public int TotalOutForDelivery { get; set; }
        public int TotalDeliveredToday { get; set; }
        public int TotalFailedToday { get; set; }
        public int TotalActiveAgents { get; set; }
        public List<DeliveryAgentDto> AvailableAgents { get; set; } = new();
        public List<DeliveryAssignmentDto> RecentAssignments { get; set; } = new();
    }

    // =====================================================
    // Proof of Delivery DTOs
    // =====================================================

    /// <summary>
    /// Proof of delivery details
    /// </summary>
    public class ProofOfDeliveryDto
    {
        public Guid OrderId { get; set; }
        public string OrderNumber { get; set; } = string.Empty;
        public string? PhotoUrl { get; set; }
        public string? RecipientName { get; set; }
        public string? RecipientSignature { get; set; }
        public string? Notes { get; set; }
        public DateTime DeliveredAt { get; set; }
        public string DeliveredByName { get; set; } = string.Empty;
        public decimal? Latitude { get; set; }
        public decimal? Longitude { get; set; }
    }

    // =====================================================
    // Order Ready for Assignment DTO
    // =====================================================

    /// <summary>
    /// Order that is ready to be assigned to a delivery agent
    /// </summary>
    public class OrderReadyForAssignmentDto
    {
        public Guid Id { get; set; }
        public string OrderNumber { get; set; } = string.Empty;
        public string CustomerName { get; set; } = string.Empty;
        public string CustomerPhone { get; set; } = string.Empty;
        public string ShippingAddress { get; set; } = string.Empty;
        public decimal TotalAmount { get; set; }
        public string PaymentStatus { get; set; } = string.Empty;
        public string PaymentMethod { get; set; } = string.Empty;
        public DateTime OrderDate { get; set; }
        public string OrderStatus { get; set; } = string.Empty;
        public int ItemCount { get; set; }
    }

    // =====================================================
    // Earnings DTOs
    // =====================================================

    /// <summary>
    /// Delivery earning settings configured by admin
    /// </summary>
    public class DeliveryEarningSettingDto
    {
        public Guid Id { get; set; }
        public decimal EarningPerDelivery { get; set; }
        public decimal EarningPerKm { get; set; }
        public decimal BonusForCOD { get; set; }
        public decimal MinimumEarning { get; set; }
        public decimal MaximumEarning { get; set; }
        public bool IsActive { get; set; }
        public DateTime UpdatedAt { get; set; }
    }

    /// <summary>
    /// Request to update earning settings
    /// </summary>
    public class UpdateEarningSettingDto
    {
        public decimal EarningPerDelivery { get; set; }
        public decimal EarningPerKm { get; set; }
        public decimal BonusForCOD { get; set; }
        public decimal MinimumEarning { get; set; }
        public decimal MaximumEarning { get; set; }
    }

    /// <summary>
    /// Individual earning record
    /// </summary>
    public class DeliveryEarningDto
    {
        public Guid Id { get; set; }
        public Guid DeliveryAgentId { get; set; }
        public string DeliveryAgentName { get; set; } = string.Empty;
        public Guid DeliveryAssignmentId { get; set; }
        public Guid OrderId { get; set; }
        public string OrderNumber { get; set; } = string.Empty;
        public string? CustomerName { get; set; }
        public decimal BaseEarning { get; set; }
        public decimal BonusEarning { get; set; }
        public decimal TotalEarning { get; set; }
        public string EarningType { get; set; } = string.Empty;
        public string? Notes { get; set; }
        public bool IsPaid { get; set; }
        public DateTime? PaidAt { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    /// <summary>
    /// Agent's earnings summary for dashboard
    /// </summary>
    public class AgentEarningsSummaryDto
    {
        public decimal TotalEarnings { get; set; }
        public decimal PendingEarnings { get; set; }
        public decimal PaidEarnings { get; set; }
        public decimal TodayEarnings { get; set; }
        public decimal WeekEarnings { get; set; }
        public decimal MonthEarnings { get; set; }
        public int TotalDeliveriesThisMonth { get; set; }
        public List<DeliveryEarningDto> RecentEarnings { get; set; } = new();
    }

    /// <summary>
    /// Admin view of agent earnings
    /// </summary>
    public class AgentEarningsOverviewDto
    {
        public Guid AgentId { get; set; }
        public string AgentName { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string? PhoneNumber { get; set; }
        public decimal TotalEarnings { get; set; }
        public decimal PendingEarnings { get; set; }
        public decimal PaidEarnings { get; set; }
        public int TotalDeliveries { get; set; }
        public int DeliveriesThisMonth { get; set; }

        // Payment details
        public string? PaymentMethod { get; set; }
        public string? UPIId { get; set; }
        public string? BankAccountNumber { get; set; }
        public string? BankIFSC { get; set; }
        public string? BankName { get; set; }
        public string? BankAccountHolderName { get; set; }
        public string? WalletProvider { get; set; }
        public string? WalletNumber { get; set; }
    }

    /// <summary>
    /// Request to mark earnings as paid
    /// </summary>
    public class MarkEarningsPaidDto
    {
        public Guid AgentId { get; set; }
        public List<Guid>? EarningIds { get; set; }
        public decimal? Amount { get; set; }
        public string? Notes { get; set; }
    }

    // =====================================================
    // Earning Claims DTOs
    // =====================================================

    /// <summary>
    /// Earning claim details
    /// </summary>
    public class EarningClaimDto
    {
        public Guid Id { get; set; }
        public string ClaimNumber { get; set; } = string.Empty;
        public Guid DeliveryAgentId { get; set; }
        public string AgentName { get; set; } = string.Empty;
        public string? AgentEmail { get; set; }
        public string? AgentPhone { get; set; }
        public decimal ClaimAmount { get; set; }
        public string Status { get; set; } = string.Empty;

        // Request details
        public DateTime RequestedAt { get; set; }
        public string? AgentNotes { get; set; }

        // Approval details
        public DateTime? ApprovedAt { get; set; }
        public string? ApprovedByName { get; set; }
        public string? ApprovalNotes { get; set; }
        public string? RejectionReason { get; set; }

        // Payment details
        public DateTime? ProcessedAt { get; set; }
        public string? ProcessedByName { get; set; }
        public string? PaymentMethod { get; set; }
        public string? TransactionId { get; set; }
        public string? PaymentNotes { get; set; }

        // Agent payment info
        public string? AgentPaymentMethod { get; set; }
        public string? AgentUPIId { get; set; }
        public string? AgentBankAccount { get; set; }
        public string? AgentBankName { get; set; }
        public string? AgentBankIFSC { get; set; }

        public DateTime CreatedAt { get; set; }
        public List<DeliveryEarningDto> Earnings { get; set; } = new();
    }

    /// <summary>
    /// Request to create an earning claim
    /// </summary>
    public class CreateEarningClaimDto
    {
        public List<Guid>? EarningIds { get; set; } // Specific earnings to claim
        public decimal? Amount { get; set; } // Or claim up to this amount
        public string? Notes { get; set; }
    }

    /// <summary>
    /// Request to approve/reject a claim
    /// </summary>
    public class ProcessClaimDto
    {
        public string Action { get; set; } = string.Empty; // Approve, Reject
        public string? Notes { get; set; }
        public string? RejectionReason { get; set; }
    }

    /// <summary>
    /// Request to process payment for a claim
    /// </summary>
    public class ProcessPaymentDto
    {
        public string PaymentMethod { get; set; } = string.Empty; // UPI, Bank Transfer, Cash
        public string? TransactionId { get; set; }
        public string? Notes { get; set; }
    }

    /// <summary>
    /// Claim status history record
    /// </summary>
    public class ClaimStatusHistoryDto
    {
        public Guid Id { get; set; }
        public Guid ClaimId { get; set; }
        public string? PreviousStatus { get; set; }
        public string NewStatus { get; set; } = string.Empty;
        public string? Notes { get; set; }
        public Guid ChangedBy { get; set; }
        public string ChangedByName { get; set; } = string.Empty;
        public DateTime ChangedAt { get; set; }
    }

    /// <summary>
    /// Claims overview for admin/accounts
    /// </summary>
    public class ClaimsOverviewDto
    {
        public int TotalPending { get; set; }
        public int TotalApproved { get; set; }
        public int TotalProcessing { get; set; }
        public int TotalPaidThisMonth { get; set; }
        public decimal TotalPendingAmount { get; set; }
        public decimal TotalApprovedAmount { get; set; }
        public decimal TotalPaidThisMonthAmount { get; set; }
        public List<EarningClaimDto> RecentClaims { get; set; } = new();
    }

    // =====================================================
    // Agent Payment Details DTOs
    // =====================================================

    /// <summary>
    /// Agent's payment details
    /// </summary>
    public class AgentPaymentDetailsDto
    {
        public Guid AgentId { get; set; }
        public string? PaymentMethod { get; set; } // UPI, Bank, Wallet
        public string? UPIId { get; set; }
        public string? BankAccountNumber { get; set; }
        public string? BankIFSC { get; set; }
        public string? BankName { get; set; }
        public string? BankAccountHolderName { get; set; }
        public string? WalletProvider { get; set; }
        public string? WalletNumber { get; set; }
    }

    /// <summary>
    /// Request to update agent payment details
    /// </summary>
    public class UpdateAgentPaymentDetailsDto
    {
        public string PaymentMethod { get; set; } = string.Empty; // UPI, Bank, Wallet
        public string? UPIId { get; set; }
        public string? BankAccountNumber { get; set; }
        public string? BankIFSC { get; set; }
        public string? BankName { get; set; }
        public string? BankAccountHolderName { get; set; }
        public string? WalletProvider { get; set; }
        public string? WalletNumber { get; set; }
    }
}
