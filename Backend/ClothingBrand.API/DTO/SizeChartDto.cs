using System.ComponentModel.DataAnnotations;

namespace ClothingBrand.API.DTO
{
    /// <summary>
    /// Full size chart including all measurement rows. Used by admin edit + the
    /// customer Size Guide modal.
    /// </summary>
    public class SizeChartDto
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string Unit { get; set; } = "cm";
        public bool IsActive { get; set; } = true;
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
        public List<SizeChartRowDto> Rows { get; set; } = new();
    }

    public class SizeChartRowDto
    {
        public Guid Id { get; set; }
        public string SizeLabel { get; set; } = string.Empty;
        public decimal? Chest { get; set; }
        public decimal? Waist { get; set; }
        public decimal? Hip { get; set; }
        public decimal? Length { get; set; }
        public decimal? Sleeve { get; set; }
        public int DisplayOrder { get; set; }
    }

    /// <summary>Lightweight projection for the product form's dropdown.</summary>
    public class SizeChartSummaryDto
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string Unit { get; set; } = "cm";
        public bool IsActive { get; set; }
        public int RowCount { get; set; }
    }

    /// <summary>Body of POST /api/sizecharts and PUT /api/sizecharts/{id}.</summary>
    public class SizeChartSaveDto
    {
        [Required, StringLength(120, MinimumLength = 1)]
        public string Name { get; set; } = string.Empty;

        [StringLength(2000)]
        public string? Description { get; set; }

        /// <summary>Either "cm" or "in".</summary>
        [Required, RegularExpression("^(cm|in)$")]
        public string Unit { get; set; } = "cm";

        public bool IsActive { get; set; } = true;

        public List<SizeChartRowSaveDto> Rows { get; set; } = new();
    }

    public class SizeChartRowSaveDto
    {
        [Required, StringLength(40, MinimumLength = 1)]
        public string SizeLabel { get; set; } = string.Empty;

        [Range(0, 999)]
        public decimal? Chest { get; set; }

        [Range(0, 999)]
        public decimal? Waist { get; set; }

        [Range(0, 999)]
        public decimal? Hip { get; set; }

        [Range(0, 999)]
        public decimal? Length { get; set; }

        [Range(0, 999)]
        public decimal? Sleeve { get; set; }

        public int DisplayOrder { get; set; }
    }
}
