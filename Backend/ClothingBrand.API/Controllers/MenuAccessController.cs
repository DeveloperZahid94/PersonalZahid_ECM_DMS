using ClothingBrand.API.Attributes;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.Mvc;

namespace ClothingBrand.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Produces("application/json")]
    public class MenuAccessController : ApiControllerBase
    {
        private readonly IMenuAccess _menuAccessService;
        private readonly ILogger<MenuAccessController> _logger;

        public MenuAccessController(IMenuAccess menuAccessService, ILogger<MenuAccessController> logger)
        {
            _menuAccessService = menuAccessService;
            _logger = logger;
        }

        /// <summary>
        /// Get all available menu definitions
        /// </summary>
        /// <returns>List of all menu items</returns>
        [HttpGet("definitions")]
        [ProducesResponseType(StatusCodes.Status200OK)]
        public async Task<IActionResult> GetAllMenuDefinitions()
        {
            try
            {
                _logger.LogInformation("Fetching all menu definitions");
                var menus = await _menuAccessService.GetAllMenuDefinitionsAsync();

                return Ok(new
                {
                    success = true,
                    data = menus
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching menu definitions");
                return await LogErrorAndReturn(ex, "An error occurred while fetching menu definitions");
            }
        }

        /// <summary>
        /// Get menu access for the current user
        /// </summary>
        /// <returns>List of accessible menus for the user</returns>
        [HttpGet("my-menus")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status401Unauthorized)]
        public async Task<IActionResult> GetMyMenuAccess()
        {
            try
            {
                var userId = HttpContext.Items["UserId"] as Guid?;
                var userRole = HttpContext.Items["UserRole"] as string;

                _logger.LogInformation("[DEBUG] GetMyMenuAccess called - UserId: {UserId}, UserRole: {UserRole}", userId, userRole);

                if (!userId.HasValue)
                {
                    _logger.LogWarning("[DEBUG] User not authenticated - UserId is null");
                    return Unauthorized(new { success = false, message = "User not authenticated" });
                }

                _logger.LogInformation("[DEBUG] Fetching menu access for user: {UserId}", userId.Value);

                // Initialize user menu access if not exists
                await _menuAccessService.InitializeUserMenuAccessAsync(userId.Value);

                var menuAccess = await _menuAccessService.GetUserMenuAccessAsync(userId.Value);
                _logger.LogInformation("[DEBUG] Got {Count} menu items from GetUserMenuAccessAsync", menuAccess?.Count() ?? 0);

                // Filter to only accessible menus
                var accessibleMenus = menuAccess.Where(m => m.HasAccess).Select(m => new
                {
                    key = m.MenuKey,
                    label = m.Label,
                    icon = m.Icon,
                    route = m.Route
                }).ToList();

                _logger.LogInformation("[DEBUG] Returning {Count} accessible menus: {Menus}",
                    accessibleMenus.Count,
                    string.Join(", ", accessibleMenus.Select(m => m.key)));

                return Ok(new
                {
                    success = true,
                    data = accessibleMenus
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching user menu access");
                return await LogErrorAndReturn(ex, "An error occurred while fetching menu access");
            }
        }

        /// <summary>
        /// Get all Admin users with their menu access (SuperAdmin only)
        /// </summary>
        /// <returns>List of all admin users with their menu access</returns>
        [HttpGet("users")]
        [SuperAdminAuthorization]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(StatusCodes.Status403Forbidden)]
        public async Task<IActionResult> GetAllUsersMenuAccess()
        {
            try
            {
                _logger.LogInformation("Fetching all users menu access (SuperAdmin)");

                var usersAccess = await _menuAccessService.GetAllUsersMenuAccessAsync();

                return Ok(new
                {
                    success = true,
                    data = usersAccess
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching all users menu access");
                return await LogErrorAndReturn(ex, "An error occurred while fetching users menu access");
            }
        }

        /// <summary>
        /// Get menu access for a specific user (SuperAdmin only)
        /// </summary>
        /// <param name="userId">User ID</param>
        /// <returns>User's menu access details</returns>
        [HttpGet("user/{userId}")]
        [SuperAdminAuthorization]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(StatusCodes.Status403Forbidden)]
        public async Task<IActionResult> GetUserMenuAccess(Guid userId)
        {
            try
            {
                _logger.LogInformation("Fetching menu access for user: {UserId}", userId);

                // Initialize user menu access if not exists
                await _menuAccessService.InitializeUserMenuAccessAsync(userId);

                var menuAccess = await _menuAccessService.GetUserMenuAccessAsync(userId);

                return Ok(new
                {
                    success = true,
                    data = menuAccess
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching user menu access for user: {UserId}", userId);
                return await LogErrorAndReturn(ex, "An error occurred while fetching user menu access");
            }
        }

        /// <summary>
        /// Update menu access for a user (SuperAdmin only)
        /// </summary>
        /// <param name="updateDto">Update menu access data</param>
        /// <returns>Success status</returns>
        [HttpPut("update")]
        [SuperAdminAuthorization]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(StatusCodes.Status403Forbidden)]
        public async Task<IActionResult> UpdateUserMenuAccess([FromBody] UpdateMenuAccessDto updateDto)
        {
            try
            {
                _logger.LogInformation("[DEBUG] UpdateUserMenuAccess called with UserId: {UserId}", updateDto?.UserId);

                if (updateDto == null || updateDto.UserId == Guid.Empty)
                {
                    _logger.LogWarning("[DEBUG] Invalid request - updateDto is null or UserId is empty");
                    return BadRequest(new
                    {
                        success = false,
                        message = "Invalid request data"
                    });
                }

                _logger.LogInformation("[DEBUG] Updating menu access for user: {UserId}, MenuAccess items: {Count}",
                    updateDto.UserId,
                    updateDto.MenuAccess?.Count ?? 0);

                if (updateDto.MenuAccess != null)
                {
                    foreach (var item in updateDto.MenuAccess)
                    {
                        _logger.LogInformation("[DEBUG] Menu: {MenuKey}, HasAccess: {HasAccess}", item.MenuKey, item.HasAccess);
                    }
                }

                var success = await _menuAccessService.UpdateUserMenuAccessAsync(updateDto.UserId, updateDto.MenuAccess);

                if (success)
                {
                    _logger.LogInformation("[DEBUG] Successfully updated menu access for user: {UserId}", updateDto.UserId);
                    return Ok(new
                    {
                        success = true,
                        message = "Menu access updated successfully"
                    });
                }

                return BadRequest(new
                {
                    success = false,
                    message = "Failed to update menu access"
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating user menu access");
                return await LogErrorAndReturn(ex, "An error occurred while updating menu access");
            }
        }
    }
}
