using ClothingBrand.API.Attributes;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.Mvc;

namespace ClothingBrand.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Produces("application/json")]
    public class ProductsController : ApiControllerBase
    {
        private readonly IProduct _productService;
        private readonly ILogger<ProductsController> _logger;

        public ProductsController(IProduct productService, ILogger<ProductsController> logger)
        {
            _productService = productService;
            _logger = logger;
        }

        [HttpGet]
        public async Task<IActionResult> GetAllProducts()
        {
            try
            {
                var products = await _productService.GetAllProductsAsync();
                return Ok(new { success = true, data = new { products = products, totalCount = products.Count() } });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching products");
                return await LogErrorAndReturn(ex, "Error fetching products");
            }
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetProductById(Guid id)
        {
            try
            {
                var product = await _productService.GetProductByIdAsync(id);
                if (product == null)
                    return NotFound(new { success = false, message = "Product not found" });

                return Ok(new { success = true, data = product });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching product");
                return await LogErrorAndReturn(ex, "Error fetching product");
            }
        }

        [HttpGet("slug/{slug}")]
        public async Task<IActionResult> GetProductBySlug(string slug)
        {
            try
            {
                var product = await _productService.GetProductBySlugAsync(slug);
                if (product == null)
                    return NotFound(new { success = false, message = "Product not found" });

                return Ok(new { success = true, data = product });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching product");
                return await LogErrorAndReturn(ex, "Error fetching product");
            }
        }

        [HttpGet("category/{categoryId}")]
        public async Task<IActionResult> GetProductsByCategory(Guid categoryId)
        {
            try
            {
                var products = await _productService.GetProductsByCategoryAsync(categoryId);
                return Ok(new { success = true, data = products, count = products.Count() });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching products by category");
                return await LogErrorAndReturn(ex, "Error fetching products");
            }
        }

        [HttpGet("featured")]
        public async Task<IActionResult> GetFeaturedProducts()
        {
            try
            {
                var products = await _productService.GetFeaturedProductsAsync();
                return Ok(new { success = true, data = products, count = products.Count() });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching featured products");
                return await LogErrorAndReturn(ex, "Error fetching featured products");
            }
        }

        [HttpGet("low-stock")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> GetLowStockProducts()
        {
            try
            {
                var products = await _productService.GetLowStockProductsAsync();
                return Ok(new { success = true, data = products, count = products.Count() });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching low stock products");
                return await LogErrorAndReturn(ex, "Error fetching low stock products");
            }
        }

        [HttpPost]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> CreateProduct([FromBody] ProductSaveDto productDto)
        {
            try
            {
                var id = await _productService.CreateProductAsync(productDto);
                return CreatedAtAction(nameof(GetProductById), new { id }, new { success = true, message = "Product created successfully", data = new { id } });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error creating product");
                return await LogErrorAndReturn(ex, "Error creating product");
            }
        }

        [HttpPut("{id}")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> UpdateProduct(Guid id, [FromBody] ProductSaveDto productDto)
        {
            try
            {
                var success = await _productService.UpdateProductAsync(id, productDto);
                if (!success)
                    return NotFound(new { success = false, message = "Product not found" });

                return Ok(new { success = true, message = "Product updated successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating product");
                return await LogErrorAndReturn(ex, "Error updating product");
            }
        }

        [HttpDelete("{id}")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> DeleteProduct(Guid id)
        {
            try
            {
                _logger.LogInformation("Deleting product with ID: {ProductId}", id);

                var result = await _productService.DeleteProductAsync(id);

                if (!result.Success)
                {
                    if (result.Message.Contains("not found"))
                    {
                        _logger.LogWarning("Product with ID {ProductId} not found for deletion", id);
                        return NotFound(new { success = false, message = result.Message });
                    }

                    _logger.LogWarning("Cannot delete product {ProductId}: {Message}", id, result.Message);
                    return BadRequest(new
                    {
                        success = false,
                        message = result.Message,
                        linkedItemsCount = result.LinkedItemsCount
                    });
                }

                _logger.LogInformation("Product {ProductId} deletion result: {Action} - {Message}",
                    id, result.ActionTaken, result.Message);

                return Ok(new
                {
                    success = true,
                    message = result.Message,
                    actionTaken = result.ActionTaken.ToString()
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error deleting product");
                return await LogErrorAndReturn(ex, "Error deleting product");
            }
        }
    }
}
