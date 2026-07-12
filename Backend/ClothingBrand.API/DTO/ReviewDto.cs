namespace ClothingBrand.API.DTO
{
    public class ReviewDto
    {
        public Guid Id { get; set; }
        public Guid ProductId { get; set; }
        public string? ProductName { get; set; }
        public Guid UserId { get; set; }
        public string? UserName { get; set; }
        public string? UserEmail { get; set; }
        public int Rating { get; set; }
        public string? ReviewText { get; set; }
        public bool IsVerifiedPurchase { get; set; }
        public bool IsApproved { get; set; }
        public string? AdminNotes { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
    }

    public class ReviewCreateDto
    {
        public Guid ProductId { get; set; }
        public int Rating { get; set; }
        public string? ReviewText { get; set; }
    }

    public class ReviewApprovalDto
    {
        public bool IsApproved { get; set; }
        public string? AdminNotes { get; set; }
    }
}
