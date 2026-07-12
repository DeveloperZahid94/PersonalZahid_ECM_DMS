using ClothingBrand.API.DTO;

namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    public interface IDatabaseAdmin
    {
        Task<List<DbTableInfoDto>> GetTablesAsync();

        /// <summary>Full logical backup of the database (schema + data) via pg_dump.</summary>
        Task<(bool Ok, string? Error, byte[]? Data, string? FileName)> CreateFullBackupAsync();

        /// <summary>In-DB copy of a table to a timestamped name (e.g. orders_bak_20260618).</summary>
        Task<(bool Ok, string? Error, string? NewTable)> BackupTableAsync(string tableName);

        /// <summary>Clone any table (structure +/- data) into a brand-new table name.</summary>
        Task<(bool Ok, string? Error)> CloneTableAsync(CloneTableRequestDto request);

        /// <summary>Drop a non-protected table (used to clean up backups/clones).</summary>
        Task<(bool Ok, string? Error)> DropTableAsync(string tableName);
    }
}
