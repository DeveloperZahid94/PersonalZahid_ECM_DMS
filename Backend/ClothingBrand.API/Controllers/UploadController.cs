using Microsoft.AspNetCore.Mvc;
using ClothingBrand.API.Attributes;

namespace ClothingBrand.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Produces("application/json")]
    public class UploadController : ApiControllerBase
    {
        private readonly IWebHostEnvironment _environment;
        private readonly ILogger<UploadController> _logger;

        public UploadController(IWebHostEnvironment environment, ILogger<UploadController> logger)
        {
            _environment = environment;
            _logger = logger;
        }

        [HttpPost("product-image")]
        [RoleAuthorization("Admin")]
        [RequestSizeLimit(10_485_760)] // 10 MB limit
        public async Task<IActionResult> UploadProductImage(IFormFile file, [FromServices] Services.UploadStore store)
        {
            try
            {
                if (file == null || file.Length == 0)
                {
                    return BadRequest(new { success = false, message = "No file uploaded" });
                }

                // Validate file type
                var allowedExtensions = new[] { ".jpg", ".jpeg", ".png", ".gif", ".webp" };
                var extension = Path.GetExtension(file.FileName).ToLowerInvariant();

                if (!allowedExtensions.Contains(extension))
                {
                    return BadRequest(new { success = false, message = "Invalid file type. Only JPG, PNG, GIF, and WebP are allowed." });
                }

                // Validate file size (10 MB max)
                if (file.Length > 10_485_760)
                {
                    return BadRequest(new { success = false, message = "File size exceeds 10 MB limit" });
                }

                // Create uploads directory if it doesn't exist
                var uploadsFolder = Path.Combine(_environment.WebRootPath, "uploads", "products");
                if (!Directory.Exists(uploadsFolder))
                {
                    Directory.CreateDirectory(uploadsFolder);
                }

                // Generate unique filename
                var uniqueFileName = $"{Guid.NewGuid()}{extension}";
                var filePath = Path.Combine(uploadsFolder, uniqueFileName);

                // Save file
                using (var fileStream = new FileStream(filePath, FileMode.Create))
                {
                    await file.CopyToAsync(fileStream);
                }
                await store.KeepAsync(filePath);

                // Return URL
                var imageUrl = $"/uploads/products/{uniqueFileName}";

                return Ok(new
                {
                    success = true,
                    data = new
                    {
                        url = imageUrl,
                        filename = uniqueFileName
                    },
                    message = "Image uploaded successfully"
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error uploading product image");
                return await LogErrorAndReturn(ex, "Error uploading image");
            }
        }

        [HttpDelete("product-image/{filename}")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> DeleteProductImage(string filename, [FromServices] Services.UploadStore store)
        {
            try
            {
                var filePath = Path.Combine(_environment.WebRootPath, "uploads", "products", Path.GetFileName(filename));

                if (System.IO.File.Exists(filePath))
                {
                    System.IO.File.Delete(filePath);
                    await store.ForgetAsync(filePath);
                    return Ok(new { success = true, message = "Image deleted successfully" });
                }

                return NotFound(new { success = false, message = "Image not found" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error deleting product image");
                return await LogErrorAndReturn(ex, "Error deleting image");
            }
        }
    }
}
