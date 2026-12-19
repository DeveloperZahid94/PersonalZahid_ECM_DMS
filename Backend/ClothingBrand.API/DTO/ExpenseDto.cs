namespace ClothingBrand.API.DTO
{
    // Dates travel as "yyyy-MM-dd" text: an expense happens on a day, not at an instant.
    // Amounts are rupees with at most two decimals.

    public class ExpenseListQuery
    {
        public string? From { get; set; }
        public string? To { get; set; }
        /// <summary>all | owed (on credit + part paid) | unpaid | partial | paid | void</summary>
        public string? Status { get; set; }
        public string? Q { get; set; }
        public Guid? SupplierId { get; set; }
        public Guid? CategoryId { get; set; }
        public int Page { get; set; } = 1;
        public int PageSize { get; set; } = 25;
    }

    public class ExpenseSummaryDto
    {
        public int Count { get; set; }
        public decimal Spent { get; set; }
        public decimal Paid { get; set; }
        public decimal Owed { get; set; }
        public int Unpaid { get; set; }
        public int Partial { get; set; }
        public int PaidCount { get; set; }
        public int Void { get; set; }
        public int Overdue { get; set; }
    }

    public class ExpenseRowDto
    {
        public Guid Id { get; set; }
        public string Date { get; set; } = "";
        public Guid CategoryId { get; set; }
        public string Category { get; set; } = "";
        public Guid? SupplierId { get; set; }
        public string? Supplier { get; set; }
        public string? Description { get; set; }
        public string? Reference { get; set; }
        public decimal Amount { get; set; }
        public decimal Paid { get; set; }
        public decimal Due { get; set; }
        /// <summary>unpaid (on credit) | partial | paid | void</summary>
        public string Status { get; set; } = "";
        public string? DueDate { get; set; }
        public bool Overdue { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    public class ExpensePageDto
    {
        public ExpenseSummaryDto Summary { get; set; } = new();
        public List<ExpenseRowDto> Items { get; set; } = new();
        public int Total { get; set; }
    }

    public class ExpensePaymentDto
    {
        public Guid Id { get; set; }
        public string Kind { get; set; } = "";
        public decimal Amount { get; set; }
        /// <summary>cash | upi | bank | card | cheque | advance (taken from the supplier's advance)</summary>
        public string Method { get; set; } = "";
        public string PaidOn { get; set; } = "";
        public string? TransactionRef { get; set; }
        public string? Note { get; set; }
        public string? By { get; set; }
        public DateTime At { get; set; }
        public DateTime? VoidedAt { get; set; }
        public string? VoidReason { get; set; }
    }

    public class ExpenseDetailDto : ExpenseRowDto
    {
        public int Version { get; set; }
        public string? CreatedBy { get; set; }
        public DateTime? VoidedAt { get; set; }
        public string? VoidReason { get; set; }
        public string? VoidedBy { get; set; }
        /// <summary>Unused advance the supplier holds, which can pay this expense.</summary>
        public decimal AdvanceAvailable { get; set; }
        public List<ExpensePaymentDto> Payments { get; set; } = new();
        /// <summary>True when the same save arrived twice and the first one is returned.</summary>
        public bool Duplicate { get; set; }
    }

    /// <summary>Adds or changes an expense. How it was paid is only read when adding.</summary>
    public class ExpenseSaveDto
    {
        public string? Date { get; set; }
        public string? Category { get; set; }
        public Guid? SupplierId { get; set; }
        public decimal Amount { get; set; }
        public string? Description { get; set; }
        public string? Reference { get; set; }
        public string? DueDate { get; set; }
        public int Version { get; set; }

        /// <summary>full | part | credit</summary>
        public string? Payment { get; set; }
        public decimal PaidNow { get; set; }
        public string? Method { get; set; }
        public string? TransactionRef { get; set; }
        public decimal UseAdvance { get; set; }
        /// <summary>Made once per form by the browser, so a double click saves one expense.</summary>
        public Guid? Key { get; set; }
    }

    public class ExpensePayDto
    {
        public decimal Amount { get; set; }
        public string? Method { get; set; }
        public string? PaidOn { get; set; }
        public string? TransactionRef { get; set; }
        public string? Note { get; set; }
        public Guid? Key { get; set; }
    }

    public class ExpenseVoidDto
    {
        public string? Reason { get; set; }
    }

    public class ExpenseCategoryDto
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = "";
        public int Uses { get; set; }
    }

    public class SupplierDto
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = "";
        public string? Phone { get; set; }
        public string? Email { get; set; }
        public string? Gstin { get; set; }
        public string? Address { get; set; }
        public string? Note { get; set; }
        public int Version { get; set; }
        public bool Archived { get; set; }
        public decimal Owed { get; set; }
        public decimal Advance { get; set; }
        public int OpenBills { get; set; }
        public decimal Bought { get; set; }
        public string? LastActivity { get; set; }
    }

    public class SupplierSaveDto
    {
        public string? Name { get; set; }
        public string? Phone { get; set; }
        public string? Email { get; set; }
        public string? Gstin { get; set; }
        public string? Address { get; set; }
        public string? Note { get; set; }
        public int Version { get; set; }
    }

    public class SupplierAdvanceDto
    {
        public decimal Amount { get; set; }
        public string? Method { get; set; }
        public string? PaidOn { get; set; }
        public string? TransactionRef { get; set; }
        public string? Note { get; set; }
        public Guid? Key { get; set; }
    }

    public class SupplierOpenBillDto
    {
        public Guid Id { get; set; }
        public string Date { get; set; } = "";
        public string Category { get; set; } = "";
        public string? Description { get; set; }
        public string? Reference { get; set; }
        public decimal Amount { get; set; }
        public decimal Due { get; set; }
        public string? DueDate { get; set; }
        public bool Overdue { get; set; }
    }

    public class SupplierLedgerEntryDto
    {
        /// <summary>bill | payment | advance | from_advance</summary>
        public string Type { get; set; } = "";
        public Guid Id { get; set; }
        public Guid? ExpenseId { get; set; }
        public string Date { get; set; } = "";
        public decimal Amount { get; set; }
        public string? Method { get; set; }
        public string? Text { get; set; }
        public string? Reference { get; set; }
        public bool Voided { get; set; }
        public string? VoidReason { get; set; }
    }

    public class SupplierLedgerDto : SupplierDto
    {
        public List<SupplierOpenBillDto> Open { get; set; } = new();
        public List<SupplierLedgerEntryDto> Entries { get; set; } = new();
    }

    public class ExpenseReportDto
    {
        public string From { get; set; } = "";
        public string To { get; set; } = "";
        public decimal Spent { get; set; }
        public int Count { get; set; }
        public decimal PreviousSpent { get; set; }
        public decimal PaidOnSpot { get; set; }
        public decimal OnCredit { get; set; }
        public decimal PaidOut { get; set; }
        public decimal AdvancesGiven { get; set; }
        public Dictionary<string, decimal> ByMethod { get; set; } = new();
        public decimal OwedNow { get; set; }
        public decimal AdvanceNow { get; set; }
        public int OverdueCount { get; set; }
        public decimal OverdueAmount { get; set; }
        /// <summary>Paid orders placed in the period, so the report can show what is left after expenses.</summary>
        public decimal Sales { get; set; }
        public int SalesOrders { get; set; }
        /// <summary>The same sales split by where they were made: the website, or billed at the store.</summary>
        public decimal SalesOnline { get; set; }
        public decimal SalesStore { get; set; }
        public List<ExpenseReportCategoryDto> ByCategory { get; set; } = new();
        public List<ExpenseReportSupplierDto> BySupplier { get; set; } = new();
        public List<ExpenseReportDayDto> Daily { get; set; } = new();
    }

    public class ExpenseReportCategoryDto
    {
        public string Name { get; set; } = "";
        public decimal Amount { get; set; }
        public int Count { get; set; }
    }

    public class ExpenseReportSupplierDto
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = "";
        public decimal Spent { get; set; }
        public decimal Paid { get; set; }
        public decimal Owed { get; set; }
        public decimal Advance { get; set; }
    }

    public class ExpenseReportDayDto
    {
        public string Day { get; set; } = "";
        public decimal Spent { get; set; }
        public decimal Paid { get; set; }
    }
}
