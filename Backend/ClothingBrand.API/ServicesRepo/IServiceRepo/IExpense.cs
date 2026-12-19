using ClothingBrand.API.DTO;

namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    /// <summary>
    /// The expense tracker: expenses (paid in full, part paid or on credit), suppliers and the
    /// advances paid to them, and the expense report. Anything the person must fix is thrown as
    /// <see cref="ExpenseProblem"/>, with a message to show them.
    /// </summary>
    public interface IExpense
    {
        Task<bool> IsInstalledAsync();

        Task<ExpensePageDto> ListAsync(ExpenseListQuery query);
        Task<ExpenseDetailDto?> GetAsync(Guid id);
        Task<ExpenseDetailDto> CreateAsync(ExpenseSaveDto expense, Guid userId);
        Task<ExpenseDetailDto> UpdateAsync(Guid id, ExpenseSaveDto expense);
        Task<ExpenseDetailDto> PayAsync(Guid id, ExpensePayDto payment, Guid userId);
        Task VoidAsync(Guid id, string? reason, Guid userId);
        Task VoidPaymentAsync(Guid paymentId, string? reason, Guid userId);
        Task<List<ExpenseCategoryDto>> GetCategoriesAsync();

        Task<List<SupplierDto>> GetSuppliersAsync(bool includeArchived);
        Task<SupplierLedgerDto?> GetSupplierLedgerAsync(Guid id);
        Task<SupplierDto> SaveSupplierAsync(Guid? id, SupplierSaveDto supplier);
        Task ArchiveSupplierAsync(Guid id);
        Task RestoreSupplierAsync(Guid id);
        Task<SupplierLedgerDto> GiveAdvanceAsync(Guid supplierId, SupplierAdvanceDto advance, Guid userId);

        Task<ExpenseReportDto> GetReportAsync(string? from, string? to);
    }

    /// <summary>Something the person asked for that cannot be done, and why.</summary>
    public class ExpenseProblem : Exception
    {
        public int Status { get; }
        public ExpenseProblem(string message, int status = 400) : base(message) => Status = status;
    }
}
