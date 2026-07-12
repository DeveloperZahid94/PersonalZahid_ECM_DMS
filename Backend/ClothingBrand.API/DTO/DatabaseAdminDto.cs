namespace ClothingBrand.API.DTO
{
    public class DbTableInfoDto
    {
        public string Name { get; set; } = string.Empty;
        public long ApproxRows { get; set; }
        // Core business tables are protected from drop/overwrite.
        public bool IsProtected { get; set; }
    }

    public class CloneTableRequestDto
    {
        public string SourceTable { get; set; } = string.Empty;
        public string NewTableName { get; set; } = string.Empty;
        // When false, only the structure is copied (no rows).
        public bool IncludeData { get; set; } = true;
    }

    public class TableNameDto
    {
        public string TableName { get; set; } = string.Empty;
    }
}
