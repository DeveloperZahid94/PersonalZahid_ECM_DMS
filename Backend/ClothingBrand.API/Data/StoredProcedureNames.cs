namespace ClothingBrand.API.Data
{
    public static class StoredProcedureNames
    {
        // Product procedures
        public const string GetProductListing = "sp_getproductlisting";
        public const string GetLowStockProducts = "sp_getlowstockproducts";

        // Order procedures
        public const string GetOrderDetails = "sp_getorderdetails";
        public const string CreateOrder = "sp_createorder";
        public const string GetCustomerOrderHistory = "sp_getcustomerorderhistory";

        // Report procedures
        public const string GetSalesReport = "sp_getsalesreport";
        public const string GetTopSellingProducts = "sp_gettopsellingproducts";
        public const string GetDashboardStats = "sp_getdashboardstats";
    }
}
