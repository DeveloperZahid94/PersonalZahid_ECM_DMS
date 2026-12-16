using System.Data;
using ClothingBrand.API.Demo;
using Npgsql;

namespace ClothingBrand.API.Data
{
    public class DapperContext
    {
        private readonly string _connectionString;
        private readonly string _demoConnectionString;

        public DapperContext(IConfiguration configuration)
        {
            _connectionString = configuration.GetConnectionString("DefaultConnection")
                ?? throw new InvalidOperationException("Connection string 'DefaultConnection' not found.");
            _demoConnectionString = DemoDatabase.ConnectionStringFor(_connectionString);
        }

        /// <summary>The store's database, or the sample one while the request is in demo mode.</summary>
        public IDbConnection CreateConnection()
            => new NpgsqlConnection(DemoMode.IsActive ? _demoConnectionString : _connectionString);
    }
}
