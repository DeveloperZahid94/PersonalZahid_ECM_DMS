using ClothingBrand.API.DTO;

namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    /// <summary>
    /// Interface for delivery management operations
    /// </summary>
    public interface IDelivery
    {
        // =====================================================
        // Assignment Operations
        // =====================================================

        /// <summary>
        /// Get a delivery assignment by its ID
        /// </summary>
        Task<DeliveryAssignmentDto?> GetAssignmentByIdAsync(Guid assignmentId);

        /// <summary>
        /// Get a delivery assignment by order ID
        /// </summary>
        Task<DeliveryAssignmentDto?> GetAssignmentByOrderIdAsync(Guid orderId);

        /// <summary>
        /// Get all assignments for a specific delivery agent
        /// </summary>
        Task<IEnumerable<DeliveryAssignmentDto>> GetAssignmentsByAgentIdAsync(Guid agentId);

        /// <summary>
        /// Get all assignments by status
        /// </summary>
        Task<IEnumerable<DeliveryAssignmentDto>> GetAssignmentsByStatusAsync(string status);

        /// <summary>
        /// Get all delivery assignments
        /// </summary>
        Task<IEnumerable<DeliveryAssignmentDto>> GetAllAssignmentsAsync();

        /// <summary>
        /// Create a new delivery assignment
        /// </summary>
        Task<Guid> CreateAssignmentAsync(CreateDeliveryAssignmentDto dto, Guid assignedBy);

        /// <summary>
        /// Reassign delivery to a different agent
        /// </summary>
        Task<bool> ReassignDeliveryAsync(Guid assignmentId, ReassignDeliveryDto dto, Guid reassignedBy);

        /// <summary>
        /// Cancel a delivery assignment
        /// </summary>
        Task<bool> CancelAssignmentAsync(Guid assignmentId, Guid cancelledBy, string reason);

        // =====================================================
        // Status Operations
        // =====================================================

        /// <summary>
        /// Update delivery status with optional notes and proof
        /// </summary>
        Task<bool> UpdateDeliveryStatusAsync(Guid assignmentId, UpdateDeliveryStatusDto dto, Guid updatedBy);

        /// <summary>
        /// Get status history for a delivery assignment
        /// </summary>
        Task<IEnumerable<DeliveryStatusHistoryDto>> GetStatusHistoryAsync(Guid assignmentId);

        /// <summary>
        /// Get status history by order ID
        /// </summary>
        Task<IEnumerable<DeliveryStatusHistoryDto>> GetStatusHistoryByOrderAsync(Guid orderId);

        // =====================================================
        // Delivery Agent Operations
        // =====================================================

        /// <summary>
        /// Get delivery agent's dashboard data
        /// </summary>
        Task<DeliveryAgentDashboardDto> GetAgentDashboardAsync(Guid agentId);

        /// <summary>
        /// Get all delivery agents
        /// </summary>
        Task<IEnumerable<DeliveryAgentDto>> GetAllDeliveryAgentsAsync();

        /// <summary>
        /// Get available delivery agents (not overloaded with deliveries)
        /// </summary>
        Task<IEnumerable<DeliveryAgentDto>> GetAvailableAgentsAsync();

        /// <summary>
        /// Get a delivery agent by ID
        /// </summary>
        Task<DeliveryAgentDto?> GetDeliveryAgentByIdAsync(Guid agentId);

        /// <summary>
        /// Create a new delivery agent
        /// </summary>
        Task<Guid> CreateDeliveryAgentAsync(CreateDeliveryAgentDto dto);

        /// <summary>
        /// Update delivery agent details
        /// </summary>
        Task<bool> UpdateDeliveryAgentAsync(Guid agentId, UpdateDeliveryAgentDto dto);

        /// <summary>
        /// Deactivate a delivery agent
        /// </summary>
        Task<bool> DeactivateDeliveryAgentAsync(Guid agentId);

        // =====================================================
        // Admin Operations
        // =====================================================

        /// <summary>
        /// Get delivery overview statistics for admin dashboard
        /// </summary>
        Task<DeliveryOverviewDto> GetDeliveryOverviewAsync();

        /// <summary>
        /// Get orders ready for delivery assignment (confirmed/processing orders)
        /// </summary>
        Task<IEnumerable<OrderReadyForAssignmentDto>> GetOrdersReadyForAssignmentAsync();

        /// <summary>
        /// Get proof of delivery for an order
        /// </summary>
        Task<ProofOfDeliveryDto?> GetProofOfDeliveryAsync(Guid orderId);

        // =====================================================
        // Earnings Operations
        // =====================================================

        /// <summary>
        /// Get current earning settings
        /// </summary>
        Task<DeliveryEarningSettingDto?> GetEarningSettingsAsync();

        /// <summary>
        /// Update earning settings
        /// </summary>
        Task<bool> UpdateEarningSettingsAsync(UpdateEarningSettingDto dto, Guid updatedBy);

        /// <summary>
        /// Get agent's earnings summary
        /// </summary>
        Task<AgentEarningsSummaryDto> GetAgentEarningsSummaryAsync(Guid agentId);

        /// <summary>
        /// Get agent's earnings history
        /// </summary>
        Task<IEnumerable<DeliveryEarningDto>> GetAgentEarningsHistoryAsync(Guid agentId, DateTime? fromDate = null, DateTime? toDate = null);

        /// <summary>
        /// Get all agents' earnings overview (admin)
        /// </summary>
        Task<IEnumerable<AgentEarningsOverviewDto>> GetAllAgentsEarningsAsync();

        /// <summary>
        /// Mark earnings as paid
        /// </summary>
        Task<bool> MarkEarningsAsPaidAsync(MarkEarningsPaidDto dto, Guid paidBy);

        /// <summary>
        /// Add earning for a completed delivery (called internally when delivery is marked as completed)
        /// </summary>
        Task<Guid?> AddDeliveryEarningAsync(Guid assignmentId, Guid agentId, Guid orderId, bool isCOD);

        // =====================================================
        // Earning Claims Operations
        // =====================================================

        /// <summary>
        /// Get claims overview for admin/accounts dashboard
        /// </summary>
        Task<ClaimsOverviewDto> GetClaimsOverviewAsync();

        /// <summary>
        /// Get all earning claims with optional filters
        /// </summary>
        Task<IEnumerable<EarningClaimDto>> GetAllClaimsAsync(string? status = null);

        /// <summary>
        /// Get a specific claim by ID
        /// </summary>
        Task<EarningClaimDto?> GetClaimByIdAsync(Guid claimId);

        /// <summary>
        /// Get claims for a specific agent
        /// </summary>
        Task<IEnumerable<EarningClaimDto>> GetClaimsByAgentAsync(Guid agentId);

        /// <summary>
        /// Get agent's unclaimed earnings
        /// </summary>
        Task<IEnumerable<DeliveryEarningDto>> GetUnclaimedEarningsAsync(Guid agentId);

        /// <summary>
        /// Create a new earning claim (agent requests payout)
        /// </summary>
        Task<Guid> CreateClaimAsync(Guid agentId, CreateEarningClaimDto dto);

        /// <summary>
        /// Approve or reject a claim (admin)
        /// </summary>
        Task<bool> ProcessClaimAsync(Guid claimId, ProcessClaimDto dto, Guid processedBy);

        /// <summary>
        /// Mark claim as processing (accounts starts payment)
        /// </summary>
        Task<bool> StartProcessingClaimAsync(Guid claimId, Guid processedBy);

        /// <summary>
        /// Complete payment for a claim (accounts)
        /// </summary>
        Task<bool> CompletePaymentAsync(Guid claimId, ProcessPaymentDto dto, Guid paidBy);

        /// <summary>
        /// Get claim status history
        /// </summary>
        Task<IEnumerable<ClaimStatusHistoryDto>> GetClaimHistoryAsync(Guid claimId);

        /// <summary>
        /// Cancel a pending claim (agent)
        /// </summary>
        Task<bool> CancelClaimAsync(Guid claimId, Guid agentId);

        // =====================================================
        // Agent Payment Details Operations
        // =====================================================

        /// <summary>
        /// Get agent's payment details
        /// </summary>
        Task<AgentPaymentDetailsDto?> GetAgentPaymentDetailsAsync(Guid agentId);

        /// <summary>
        /// Update agent's payment details
        /// </summary>
        Task<bool> UpdateAgentPaymentDetailsAsync(Guid agentId, UpdateAgentPaymentDetailsDto dto);
    }
}
