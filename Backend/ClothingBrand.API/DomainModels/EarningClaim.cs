namespace ClothingBrand.API.DomainModels
{
    public class EarningClaim
    {
        public Guid Id { get; set; }
        public string ClaimNumber { get; set; } = string.Empty;
        public Guid DeliveryAgentId { get; set; }
        public decimal ClaimAmount { get; set; }
        public string Status { get; set; } = ClaimStatus.Pending;

        // Request details
        public DateTime RequestedAt { get; set; }
        public string? AgentNotes { get; set; }

        // Admin approval
        public DateTime? ApprovedAt { get; set; }
        public Guid? ApprovedBy { get; set; }
        public string? ApprovalNotes { get; set; }
        public string? RejectionReason { get; set; }

        // Payment processing
        public DateTime? ProcessedAt { get; set; }
        public Guid? ProcessedBy { get; set; }
        public string? PaymentMethod { get; set; }
        public string? TransactionId { get; set; }
        public string? PaymentNotes { get; set; }

        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }

        // Navigation properties for display
        public string? AgentName { get; set; }
        public string? AgentEmail { get; set; }
        public string? AgentPhone { get; set; }
        public string? AgentPaymentMethod { get; set; }
        public string? AgentUPIId { get; set; }
        public string? AgentBankAccount { get; set; }
        public string? ApprovedByName { get; set; }
        public string? ProcessedByName { get; set; }
    }

    public static class ClaimStatus
    {
        public const string Pending = "Pending";
        public const string Approved = "Approved";
        public const string Rejected = "Rejected";
        public const string Processing = "Processing";
        public const string Paid = "Paid";
        public const string Cancelled = "Cancelled";

        public static bool CanApprove(string status) => status == Pending;
        public static bool CanReject(string status) => status == Pending;
        public static bool CanProcess(string status) => status == Approved;
        public static bool CanMarkPaid(string status) => status == Processing;
        public static bool CanCancel(string status) => status == Pending;
    }

    public class ClaimStatusHistory
    {
        public Guid Id { get; set; }
        public Guid ClaimId { get; set; }
        public string? PreviousStatus { get; set; }
        public string NewStatus { get; set; } = string.Empty;
        public string? Notes { get; set; }
        public Guid ChangedBy { get; set; }
        public DateTime ChangedAt { get; set; }
        public string? ChangedByName { get; set; }
    }

    public class AgentPaymentDetails
    {
        public Guid AgentId { get; set; }
        public string? PaymentMethod { get; set; }
        public string? UPIId { get; set; }
        public string? BankAccountNumber { get; set; }
        public string? BankIFSC { get; set; }
        public string? BankName { get; set; }
        public string? BankAccountHolderName { get; set; }
        public string? WalletProvider { get; set; }
        public string? WalletNumber { get; set; }
    }
}
