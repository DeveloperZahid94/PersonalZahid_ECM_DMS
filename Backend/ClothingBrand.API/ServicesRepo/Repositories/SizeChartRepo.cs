using ClothingBrand.API.Data;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Dapper;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    /// <summary>
    /// CRUD for size-chart templates. Each chart owns a set of measurement rows;
    /// updates always REPLACE the row set so admins don't have to track row ids.
    /// </summary>
    public class SizeChartRepo : ISizeChart
    {
        private readonly DapperContext _context;
        private readonly ILogger<SizeChartRepo> _logger;

        public SizeChartRepo(DapperContext context, ILogger<SizeChartRepo> logger)
        {
            _context = context;
            _logger = logger;
        }

        public async Task<List<SizeChartSummaryDto>> ListSummariesAsync(bool includeInactive = false)
        {
            using var conn = _context.CreateConnection();

            var sql = @"
                SELECT
                    c.id, c.name, c.unit, c.isactive,
                    COALESCE((SELECT COUNT(*) FROM sizechartrows r WHERE r.sizechartid = c.id), 0) AS rowcount
                FROM sizecharts c
                " + (includeInactive ? "" : "WHERE c.isactive = TRUE ") + @"
                ORDER BY c.name";

            var rows = await conn.QueryAsync<dynamic>(sql);

            return rows.Select(r => new SizeChartSummaryDto
            {
                Id = r.id,
                Name = r.name,
                Unit = r.unit,
                IsActive = r.isactive,
                RowCount = (int)r.rowcount
            }).ToList();
        }

        public async Task<SizeChartDto?> GetByIdAsync(Guid id)
        {
            using var conn = _context.CreateConnection();

            var chart = await conn.QueryFirstOrDefaultAsync<dynamic>(@"
                SELECT id, name, description, unit, isactive, createdat, updatedat
                FROM sizecharts WHERE id = @Id LIMIT 1",
                new { Id = id });

            if (chart == null) return null;

            var rows = await conn.QueryAsync<dynamic>(@"
                SELECT id, sizelabel, chest, waist, hip, length, sleeve, displayorder
                FROM sizechartrows
                WHERE sizechartid = @Id
                ORDER BY displayorder, sizelabel",
                new { Id = id });

            return new SizeChartDto
            {
                Id = chart.id,
                Name = chart.name,
                Description = chart.description,
                Unit = chart.unit,
                IsActive = chart.isactive,
                CreatedAt = chart.createdat,
                UpdatedAt = chart.updatedat,
                Rows = rows.Select(r => new SizeChartRowDto
                {
                    Id = r.id,
                    SizeLabel = r.sizelabel,
                    Chest = r.chest,
                    Waist = r.waist,
                    Hip = r.hip,
                    Length = r.length,
                    Sleeve = r.sleeve,
                    DisplayOrder = r.displayorder
                }).ToList()
            };
        }

        public async Task<SizeChartDto?> GetForProductAsync(Guid productId)
        {
            using var conn = _context.CreateConnection();

            var chartId = await conn.ExecuteScalarAsync<Guid?>(
                "SELECT sizechartid FROM products WHERE id = @Id",
                new { Id = productId });

            if (chartId == null) return null;
            return await GetByIdAsync(chartId.Value);
        }

        public async Task<Guid> CreateAsync(SizeChartSaveDto dto)
        {
            using var conn = _context.CreateConnection();
            conn.Open();
            using var tx = conn.BeginTransaction();

            try
            {
                var newId = await conn.ExecuteScalarAsync<Guid>(@"
                    INSERT INTO sizecharts (name, description, unit, isactive, createdat, updatedat)
                    VALUES (@Name, NULLIF(@Description, ''), @Unit, @IsActive, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                    RETURNING id",
                    new { dto.Name, dto.Description, dto.Unit, dto.IsActive }, tx);

                await InsertRowsAsync(conn, tx, newId, dto.Rows);

                tx.Commit();
                return newId;
            }
            catch
            {
                tx.Rollback();
                throw;
            }
        }

        public async Task<bool> UpdateAsync(Guid id, SizeChartSaveDto dto)
        {
            using var conn = _context.CreateConnection();
            conn.Open();
            using var tx = conn.BeginTransaction();

            try
            {
                var affected = await conn.ExecuteAsync(@"
                    UPDATE sizecharts SET
                        name        = @Name,
                        description = NULLIF(@Description, ''),
                        unit        = @Unit,
                        isactive    = @IsActive,
                        updatedat   = CURRENT_TIMESTAMP
                    WHERE id = @Id",
                    new { Id = id, dto.Name, dto.Description, dto.Unit, dto.IsActive }, tx);

                if (affected == 0)
                {
                    tx.Rollback();
                    return false;
                }

                // Replace rows wholesale — simplest, and matches how the admin form
                // submits the entire row list every time.
                await conn.ExecuteAsync("DELETE FROM sizechartrows WHERE sizechartid = @Id",
                    new { Id = id }, tx);

                await InsertRowsAsync(conn, tx, id, dto.Rows);

                tx.Commit();
                return true;
            }
            catch
            {
                tx.Rollback();
                throw;
            }
        }

        public async Task<bool> DeleteAsync(Guid id)
        {
            using var conn = _context.CreateConnection();
            // Rows cascade via FK ON DELETE CASCADE. Products that referenced this
            // chart get sizechartid set to NULL via ON DELETE SET NULL.
            var affected = await conn.ExecuteAsync(
                "DELETE FROM sizecharts WHERE id = @Id", new { Id = id });
            return affected > 0;
        }

        private static async Task InsertRowsAsync(
            System.Data.IDbConnection conn,
            System.Data.IDbTransaction tx,
            Guid chartId,
            List<SizeChartRowSaveDto> rows)
        {
            if (rows == null || rows.Count == 0) return;

            const string sql = @"
                INSERT INTO sizechartrows
                    (sizechartid, sizelabel, chest, waist, hip, length, sleeve, displayorder)
                VALUES
                    (@ChartId, @SizeLabel, @Chest, @Waist, @Hip, @Length, @Sleeve, @DisplayOrder)";

            int i = 0;
            foreach (var r in rows)
            {
                await conn.ExecuteAsync(sql, new
                {
                    ChartId = chartId,
                    r.SizeLabel,
                    r.Chest,
                    r.Waist,
                    r.Hip,
                    r.Length,
                    r.Sleeve,
                    DisplayOrder = r.DisplayOrder > 0 ? r.DisplayOrder : i
                }, tx);
                i++;
            }
        }
    }
}
