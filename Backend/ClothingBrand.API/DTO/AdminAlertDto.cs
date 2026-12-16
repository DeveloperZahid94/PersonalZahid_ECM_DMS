namespace ClothingBrand.API.DTO
{
    public class AdminAlertDto
    {
        public Guid Id { get; set; }
        public string Message { get; set; } = string.Empty;
        public string Level { get; set; } = "info";       // info | warning | payment
        public string? ActionLabel { get; set; }
        public string? ActionUrl { get; set; }
        public bool IsActive { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }

    public class AdminAlertSaveDto
    {
        public string Message { get; set; } = string.Empty;
        public string Level { get; set; } = "info";
        public string? ActionLabel { get; set; }
        public string? ActionUrl { get; set; }
        public bool IsActive { get; set; } = true;
    }
}
