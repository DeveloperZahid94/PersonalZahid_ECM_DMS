namespace ClothingBrand.API.DomainModels
{
    public class MenuAccess
    {
        public Guid Id { get; set; }
        public Guid UserId { get; set; }
        public string MenuKey { get; set; } = string.Empty;
        public bool HasAccess { get; set; } = true;
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }

    public class MenuDefinition
    {
        public string Key { get; set; } = string.Empty;
        public string Label { get; set; } = string.Empty;
        public string Icon { get; set; } = string.Empty;
        public string Route { get; set; } = string.Empty;
        public int DisplayOrder { get; set; }
    }
}
