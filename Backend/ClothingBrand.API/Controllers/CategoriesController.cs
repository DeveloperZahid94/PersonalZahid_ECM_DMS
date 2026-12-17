using ClothingBrand.API.Attributes;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.Mvc;

namespace ClothingBrand.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Produces("application/json")]
    public class CategoriesController : ApiControllerBase
    {
        private readonly ICategory _categoryService;
        private readonly ILogger<CategoriesController> _logger;

        public CategoriesController(ICategory categoryService, ILogger<CategoriesController> logger)
        {
            _categoryService = categoryService;
            _logger = logger;
        }

        /// <summary>
        /// Get all active categories
        /// </summary>
        /// <returns>List of categories</returns>
        [HttpGet]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status500InternalServerError)]
        public async Task<IActionResult> GetCategories()
        {
            try
            {
                _logger.LogInformation("Fetching all active categories");

                var categories = await _categoryService.GetAllCategoriesAsync();

                _logger.LogInformation("Successfully fetched {Count} categories", categories.Count());

                return Ok(new
                {
                    success = true,
                    data = categories,
                    count = categories.Count()
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching categories");
                return await LogErrorAndReturn(ex, "An error occurred while fetching categories");
            }
        }

        /// <summary>
        /// Get category by ID
        /// </summary>
        /// <param name="id">Category ID</param>
        /// <returns>Category details</returns>
        [HttpGet("{id}")]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        [ProducesResponseType(StatusCodes.Status500InternalServerError)]
        public async Task<IActionResult> GetCategoryById(Guid id)
        {
            try
            {
                _logger.LogInformation("Fetching category with ID: {CategoryId}", id);

                var category = await _categoryService.GetCategoryByIdAsync(id);

                if (category == null)
                {
                    _logger.LogWarning("Category with ID {CategoryId} not found", id);
                    return NotFound(new
                    {
                        success = false,
                        message = $"Category with ID {id} not found"
                    });
                }

                _logger.LogInformation("Successfully fetched category: {CategoryName}", category.Name);

                return Ok(new
                {
                    success = true,
                    data = category
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching category with ID: {CategoryId}", id);
                return await LogErrorAndReturn(ex, "An error occurred while fetching the category");
            }
        }

        /// <summary>
        /// Get category by slug
        /// </summary>
        /// <param name="slug">Category slug</param>
        /// <returns>Category details</returns>
        [HttpGet("slug/{slug}")]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        [ProducesResponseType(StatusCodes.Status500InternalServerError)]
        public async Task<IActionResult> GetCategoryBySlug(string slug)
        {
            try
            {
                _logger.LogInformation("Fetching category with slug: {Slug}", slug);

                var category = await _categoryService.GetCategoryBySlugAsync(slug);

                if (category == null)
                {
                    _logger.LogWarning("Category with slug {Slug} not found", slug);
                    return NotFound(new
                    {
                        success = false,
                        message = $"Category with slug {slug} not found"
                    });
                }

                _logger.LogInformation("Successfully fetched category: {CategoryName}", category.Name);

                return Ok(new
                {
                    success = true,
                    data = category
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching category with slug: {Slug}", slug);
                return await LogErrorAndReturn(ex, "An error occurred while fetching the category");
            }
        }

        /// <summary>
        /// Create a new category
        /// </summary>
        /// <param name="categoryDto">Category data</param>
        /// <returns>Created category ID</returns>
        [HttpPost]
        [RoleAuthorization("Admin")]
        [ProducesResponseType(StatusCodes.Status201Created)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status500InternalServerError)]
        public async Task<IActionResult> CreateCategory([FromBody] CategorySaveDto categoryDto)
        {
            try
            {
                _logger.LogInformation("Creating new category: {CategoryName}", categoryDto.Name);

                var id = await _categoryService.CreateCategoryAsync(categoryDto);

                _logger.LogInformation("Successfully created category with ID: {CategoryId}", id);

                return CreatedAtAction(nameof(GetCategoryById), new { id }, new
                {
                    success = true,
                    message = "Category created successfully",
                    data = new { id }
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error creating category");
                return await LogErrorAndReturn(ex, "An error occurred while creating the category");
            }
        }

        /// <summary>
        /// Update an existing category
        /// </summary>
        /// <param name="id">Category ID</param>
        /// <param name="categoryDto">Updated category data</param>
        /// <returns>Success status</returns>
        [HttpPut("{id}")]
        [RoleAuthorization("Admin")]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        [ProducesResponseType(StatusCodes.Status500InternalServerError)]
        public async Task<IActionResult> UpdateCategory(Guid id, [FromBody] CategorySaveDto categoryDto)
        {
            try
            {
                _logger.LogInformation("Updating category with ID: {CategoryId}", id);

                var success = await _categoryService.UpdateCategoryAsync(id, categoryDto);

                if (!success)
                {
                    _logger.LogWarning("Category with ID {CategoryId} not found for update", id);
                    return NotFound(new
                    {
                        success = false,
                        message = $"Category with ID {id} not found"
                    });
                }

                _logger.LogInformation("Successfully updated category with ID: {CategoryId}", id);

                return Ok(new
                {
                    success = true,
                    message = "Category updated successfully"
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating category with ID: {CategoryId}", id);
                return await LogErrorAndReturn(ex, "An error occurred while updating the category");
            }
        }

        /// <summary>
        /// Delete a category (with safeguards for linked products and recent orders)
        /// </summary>
        /// <param name="id">Category ID</param>
        /// <returns>Success status with deletion details</returns>
        [HttpDelete("{id}")]
        [RoleAuthorization("Admin")]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        [ProducesResponseType(StatusCodes.Status500InternalServerError)]
        public async Task<IActionResult> DeleteCategory(Guid id)
        {
            try
            {
                _logger.LogInformation("Deleting category with ID: {CategoryId}", id);

                var result = await _categoryService.DeleteCategoryAsync(id);

                if (!result.Success)
                {
                    if (result.Message.Contains("not found"))
                    {
                        _logger.LogWarning("Category with ID {CategoryId} not found for deletion", id);
                        return NotFound(new
                        {
                            success = false,
                            message = result.Message
                        });
                    }

                    _logger.LogWarning("Cannot delete category {CategoryId}: {Message}", id, result.Message);
                    return BadRequest(new
                    {
                        success = false,
                        message = result.Message,
                        linkedItemsCount = result.LinkedItemsCount
                    });
                }

                _logger.LogInformation("Category {CategoryId} deletion result: {Action} - {Message}",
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
                _logger.LogError(ex, "Error deleting category with ID: {CategoryId}", id);
                return await LogErrorAndReturn(ex, "An error occurred while deleting the category");
            }
        }
    }
}
