namespace ClothingBrand.API.DTO
{
    public class BannerDto
    {
        public Guid Id { get; set; }
        public string Title { get; set; } = string.Empty;
        public string? Subtitle { get; set; }
        public string? Description { get; set; }
        public string ImageUrl { get; set; } = string.Empty;
        public string? ButtonText { get; set; }
        public string? ButtonLink { get; set; }
        public string? SecondaryButtonText { get; set; }
        public string? SecondaryButtonLink { get; set; }
        public int DisplayOrder { get; set; }
        public bool IsActive { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }

    public class BannerSaveDto
    {
        public string Title { get; set; } = string.Empty;
        public string? Subtitle { get; set; }
        public string? Description { get; set; }
        public string ImageUrl { get; set; } = string.Empty;
        public string? ButtonText { get; set; }
        public string? ButtonLink { get; set; }
        public string? SecondaryButtonText { get; set; }
        public string? SecondaryButtonLink { get; set; }
        public int DisplayOrder { get; set; } = 0;
        public bool IsActive { get; set; } = true;
    }

    public class BannerSettingsDto
    {
        public Guid Id { get; set; }
        public bool UseCarousel { get; set; }
        public int AutoPlayInterval { get; set; }
        public bool ShowIndicators { get; set; }
        public bool ShowArrows { get; set; }
        public DateTime UpdatedAt { get; set; }
    }

    public class BannerSettingsSaveDto
    {
        public bool UseCarousel { get; set; } = false;
        public int AutoPlayInterval { get; set; } = 5000;
        public bool ShowIndicators { get; set; } = true;
        public bool ShowArrows { get; set; } = true;
    }

    public class BannerPageDto
    {
        public List<BannerDto> Banners { get; set; } = new();
        public BannerSettingsDto Settings { get; set; } = new();
    }
}
