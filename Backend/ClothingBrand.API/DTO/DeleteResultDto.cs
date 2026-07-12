namespace ClothingBrand.API.DTO
{
    public class DeleteResultDto
    {
        public bool Success { get; set; }
        public string Message { get; set; } = string.Empty;
        public DeleteAction ActionTaken { get; set; }
        public int LinkedItemsCount { get; set; }
    }

    public enum DeleteAction
    {
        Blocked,        // Delete was blocked (products linked to category, or active orders on product)
        SoftDeleted,    // Made inactive due to recent orders (within 30 days)
        HardDeleted     // Permanently deleted (no orders in 30+ days)
    }
}
