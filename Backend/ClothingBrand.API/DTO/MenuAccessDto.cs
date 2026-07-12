namespace ClothingBrand.API.DTO
{
    public class MenuDefinitionDto
    {
        public string Key { get; set; } = string.Empty;
        public string Label { get; set; } = string.Empty;
        public string Icon { get; set; } = string.Empty;
        public string Route { get; set; } = string.Empty;
        public int DisplayOrder { get; set; }
    }

    public class MenuAccessDto
    {
        public Guid Id { get; set; }
        public Guid UserId { get; set; }
        public string MenuKey { get; set; } = string.Empty;
        public bool HasAccess { get; set; }
    }

    public class UserMenuAccessDto
    {
        public Guid UserId { get; set; }
        public string UserEmail { get; set; } = string.Empty;
        public string UserName { get; set; } = string.Empty;
        public string Role { get; set; } = string.Empty;
        public List<MenuAccessItemDto> MenuAccess { get; set; } = new List<MenuAccessItemDto>();
    }

    public class MenuAccessItemDto
    {
        public string MenuKey { get; set; } = string.Empty;
        public string Label { get; set; } = string.Empty;
        public string Icon { get; set; } = string.Empty;
        public string Route { get; set; } = string.Empty;
        public bool HasAccess { get; set; }
    }

    public class UpdateMenuAccessDto
    {
        public Guid UserId { get; set; }
        public List<MenuAccessUpdateItem> MenuAccess { get; set; } = new List<MenuAccessUpdateItem>();
    }

    public class MenuAccessUpdateItem
    {
        public string MenuKey { get; set; } = string.Empty;
        public bool HasAccess { get; set; }
    }

    public class UserAccessibleMenusDto
    {
        public List<MenuDefinitionDto> Menus { get; set; } = new List<MenuDefinitionDto>();
    }
}
