using ClothingBrand.API.Attributes;
using ClothingBrand.API.DomainModels;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.Mvc;

namespace ClothingBrand.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Produces("application/json")]
    public class DeliveryController : ApiControllerBase
    {
        private readonly IDelivery _deliveryService;
        private readonly INotification _notificationService;
        private readonly ILogger<DeliveryController> _logger;

        public DeliveryController(
            IDelivery deliveryService,
            INotification notificationService,
            ILogger<DeliveryController> logger)
        {
            _deliveryService = deliveryService;
            _notificationService = notificationService;
            _logger = logger;
        }

        // =====================================================
        // DELIVERY AGENT ENDPOINTS
        // =====================================================

        /// <summary>
        /// Get delivery agent's dashboard with stats and active deliveries
        /// </summary>
        [HttpGet("agent/dashboard")]
        [RoleAuthorization("DeliveryAgent")]
        public async Task<IActionResult> GetAgentDashboard()
        {
            try
            {
                // Get user ID from HttpContext (set by RoleAuthorizationAttribute)
                if (HttpContext.Items["UserId"] is not Guid agentId)
                {
                    _logger.LogError("UserId not found in HttpContext.Items");
                    return Unauthorized(new { success = false, message = "User ID not found. Please login again." });
                }

                _logger.LogInformation("Loading dashboard for agent: {AgentId}", agentId);
                var dashboard = await _deliveryService.GetAgentDashboardAsync(agentId);
                return Ok(new { success = true, data = dashboard });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting agent dashboard: {Message}", ex.Message);
                return StatusCode(500, new { success = false, message = $"Error loading dashboard: {ex.Message}" });
            }
        }

        /// <summary>
        /// Get agent's assigned deliveries
        /// </summary>
        [HttpGet("agent/assignments")]
        [RoleAuthorization("DeliveryAgent")]
        public async Task<IActionResult> GetMyAssignments([FromQuery] string? status = null)
        {
            try
            {
                var agentId = (Guid)HttpContext.Items["UserId"]!;
                var assignments = await _deliveryService.GetAssignmentsByAgentIdAsync(agentId);

                if (!string.IsNullOrEmpty(status))
                {
                    assignments = assignments.Where(a => a.Status.Equals(status, StringComparison.OrdinalIgnoreCase));
                }

                return Ok(new { success = true, data = assignments });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting agent assignments");
                return StatusCode(500, new { success = false, message = "Error loading assignments" });
            }
        }

        /// <summary>
        /// Get single assignment details
        /// </summary>
        [HttpGet("agent/assignments/{id}")]
        [RoleAuthorization("DeliveryAgent")]
        public async Task<IActionResult> GetAssignmentDetails(Guid id)
        {
            try
            {
                var agentId = (Guid)HttpContext.Items["UserId"]!;
                var assignment = await _deliveryService.GetAssignmentByIdAsync(id);

                if (assignment == null)
                    return NotFound(new { success = false, message = "Assignment not found" });

                // Ensure agent can only view their own assignments
                if (assignment.DeliveryAgentId != agentId)
                    return Forbid();

                return Ok(new { success = true, data = assignment });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting assignment details");
                return StatusCode(500, new { success = false, message = "Error loading assignment details" });
            }
        }

        /// <summary>
        /// Update delivery status (Accepted, PickedUp, InTransit, OutForDelivery, Delivered, FailedAttempt, Returned)
        /// </summary>
        [HttpPut("agent/assignments/{id}/status")]
        [RoleAuthorization("DeliveryAgent")]
        public async Task<IActionResult> UpdateDeliveryStatus(Guid id, [FromBody] UpdateDeliveryStatusDto dto)
        {
            try
            {
                var agentId = (Guid)HttpContext.Items["UserId"]!;
                _logger.LogInformation("Updating delivery status for assignment {AssignmentId} to {Status} by agent {AgentId}",
                    id, dto.Status, agentId);

                // Verify assignment belongs to this agent
                var assignment = await _deliveryService.GetAssignmentByIdAsync(id);
                if (assignment == null)
                {
                    _logger.LogWarning("Assignment {AssignmentId} not found", id);
                    return NotFound(new { success = false, message = "Assignment not found" });
                }

                if (assignment.DeliveryAgentId != agentId)
                {
                    _logger.LogWarning("Agent {AgentId} attempted to update assignment {AssignmentId} belonging to {OwnerAgentId}",
                        agentId, id, assignment.DeliveryAgentId);
                    return Forbid();
                }

                // Validate status
                if (!DeliveryStatus.IsValidStatus(dto.Status))
                {
                    _logger.LogWarning("Invalid status attempted: {Status}", dto.Status);
                    return BadRequest(new { success = false, message = $"Invalid status: {dto.Status}" });
                }

                var success = await _deliveryService.UpdateDeliveryStatusAsync(id, dto, agentId);

                if (!success)
                {
                    _logger.LogError("Failed to update status for assignment {AssignmentId}", id);
                    return BadRequest(new { success = false, message = "Failed to update status" });
                }

                _logger.LogInformation("Successfully updated assignment {AssignmentId} to status {Status}", id, dto.Status);
                return Ok(new { success = true, message = $"Delivery status updated to {dto.Status}" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating delivery status for assignment {AssignmentId}: {Message}", id, ex.Message);
                return StatusCode(500, new { success = false, message = $"Error updating status: {ex.Message}" });
            }
        }

        /// <summary>
        /// Get status history for an assignment
        /// </summary>
        [HttpGet("agent/assignments/{id}/history")]
        [RoleAuthorization("DeliveryAgent")]
        public async Task<IActionResult> GetAssignmentHistory(Guid id)
        {
            try
            {
                var agentId = (Guid)HttpContext.Items["UserId"]!;

                // Verify assignment belongs to this agent
                var assignment = await _deliveryService.GetAssignmentByIdAsync(id);
                if (assignment == null)
                    return NotFound(new { success = false, message = "Assignment not found" });

                if (assignment.DeliveryAgentId != agentId)
                    return Forbid();

                var history = await _deliveryService.GetStatusHistoryAsync(id);
                return Ok(new { success = true, data = history });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting assignment history");
                return StatusCode(500, new { success = false, message = "Error loading history" });
            }
        }

        // =====================================================
        // ADMIN ENDPOINTS
        // =====================================================

        /// <summary>
        /// Get delivery overview for admin dashboard
        /// </summary>
        [HttpGet("admin/overview")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> GetDeliveryOverview()
        {
            try
            {
                var overview = await _deliveryService.GetDeliveryOverviewAsync();
                return Ok(new { success = true, data = overview });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting delivery overview");
                return StatusCode(500, new { success = false, message = "Error loading overview" });
            }
        }

        /// <summary>
        /// Get all delivery assignments
        /// </summary>
        [HttpGet("admin/assignments")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> GetAllAssignments([FromQuery] string? status = null)
        {
            try
            {
                var assignments = string.IsNullOrEmpty(status)
                    ? await _deliveryService.GetAllAssignmentsAsync()
                    : await _deliveryService.GetAssignmentsByStatusAsync(status);

                return Ok(new { success = true, data = assignments });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting assignments");
                return StatusCode(500, new { success = false, message = "Error loading assignments" });
            }
        }

        /// <summary>
        /// Get single assignment details (admin)
        /// </summary>
        [HttpGet("admin/assignments/{id}")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> GetAssignmentDetailsAdmin(Guid id)
        {
            try
            {
                var assignment = await _deliveryService.GetAssignmentByIdAsync(id);

                if (assignment == null)
                    return NotFound(new { success = false, message = "Assignment not found" });

                return Ok(new { success = true, data = assignment });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting assignment details");
                return StatusCode(500, new { success = false, message = "Error loading assignment details" });
            }
        }

        /// <summary>
        /// Get orders ready for delivery assignment
        /// </summary>
        [HttpGet("admin/orders/ready-for-assignment")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> GetOrdersReadyForAssignment()
        {
            try
            {
                var orders = await _deliveryService.GetOrdersReadyForAssignmentAsync();
                return Ok(new { success = true, data = orders });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting orders ready for assignment");
                return StatusCode(500, new { success = false, message = "Error loading orders" });
            }
        }

        /// <summary>
        /// Create delivery assignment
        /// </summary>
        [HttpPost("admin/assignments")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> CreateAssignment([FromBody] CreateDeliveryAssignmentDto dto)
        {
            try
            {
                var adminId = (Guid)HttpContext.Items["UserId"]!;

                // Validate priority if provided
                if (!string.IsNullOrEmpty(dto.Priority) && !DeliveryPriority.IsValidPriority(dto.Priority))
                    return BadRequest(new { success = false, message = $"Invalid priority: {dto.Priority}" });

                var assignmentId = await _deliveryService.CreateAssignmentAsync(dto, adminId);

                return CreatedAtAction(nameof(GetAssignmentDetailsAdmin), new { id = assignmentId },
                    new { success = true, message = "Delivery assigned successfully", data = new { id = assignmentId } });
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { success = false, message = ex.Message });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error creating assignment");
                return StatusCode(500, new { success = false, message = "Error creating assignment" });
            }
        }

        /// <summary>
        /// Reassign delivery to different agent
        /// </summary>
        [HttpPut("admin/assignments/{id}/reassign")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> ReassignDelivery(Guid id, [FromBody] ReassignDeliveryDto dto)
        {
            try
            {
                var adminId = (Guid)HttpContext.Items["UserId"]!;
                var success = await _deliveryService.ReassignDeliveryAsync(id, dto, adminId);

                if (!success)
                    return NotFound(new { success = false, message = "Assignment not found" });

                return Ok(new { success = true, message = "Delivery reassigned successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error reassigning delivery");
                return StatusCode(500, new { success = false, message = "Error reassigning delivery" });
            }
        }

        /// <summary>
        /// Cancel delivery assignment
        /// </summary>
        [HttpDelete("admin/assignments/{id}")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> CancelAssignment(Guid id, [FromQuery] string reason = "Cancelled by admin")
        {
            try
            {
                var adminId = (Guid)HttpContext.Items["UserId"]!;
                var success = await _deliveryService.CancelAssignmentAsync(id, adminId, reason);

                if (!success)
                    return NotFound(new { success = false, message = "Assignment not found" });

                return Ok(new { success = true, message = "Assignment cancelled successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error cancelling assignment");
                return StatusCode(500, new { success = false, message = "Error cancelling assignment" });
            }
        }

        /// <summary>
        /// Get all delivery agents
        /// </summary>
        [HttpGet("admin/agents")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> GetDeliveryAgents()
        {
            try
            {
                var agents = await _deliveryService.GetAllDeliveryAgentsAsync();
                return Ok(new { success = true, data = agents });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting delivery agents");
                return StatusCode(500, new { success = false, message = "Error loading agents" });
            }
        }

        /// <summary>
        /// Get available delivery agents (not overloaded)
        /// </summary>
        [HttpGet("admin/agents/available")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> GetAvailableAgents()
        {
            try
            {
                var agents = await _deliveryService.GetAvailableAgentsAsync();
                return Ok(new { success = true, data = agents });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting available agents");
                return StatusCode(500, new { success = false, message = "Error loading available agents" });
            }
        }

        /// <summary>
        /// Get delivery agent by ID
        /// </summary>
        [HttpGet("admin/agents/{id}")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> GetDeliveryAgent(Guid id)
        {
            try
            {
                var agent = await _deliveryService.GetDeliveryAgentByIdAsync(id);

                if (agent == null)
                    return NotFound(new { success = false, message = "Delivery agent not found" });

                return Ok(new { success = true, data = agent });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting delivery agent");
                return StatusCode(500, new { success = false, message = "Error loading agent" });
            }
        }

        /// <summary>
        /// Create a new delivery agent
        /// </summary>
        [HttpPost("admin/agents")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> CreateDeliveryAgent([FromBody] CreateDeliveryAgentDto dto)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(dto.Email))
                    return BadRequest(new { success = false, message = "Email is required" });

                if (string.IsNullOrWhiteSpace(dto.Password) || dto.Password.Length < 6)
                    return BadRequest(new { success = false, message = "Password must be at least 6 characters" });

                if (string.IsNullOrWhiteSpace(dto.FirstName))
                    return BadRequest(new { success = false, message = "First name is required" });

                if (string.IsNullOrWhiteSpace(dto.LastName))
                    return BadRequest(new { success = false, message = "Last name is required" });

                var agentId = await _deliveryService.CreateDeliveryAgentAsync(dto);

                return CreatedAtAction(nameof(GetDeliveryAgent), new { id = agentId },
                    new { success = true, message = "Delivery agent created successfully", data = new { id = agentId } });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error creating delivery agent");

                // Check for duplicate email
                if (ex.Message.Contains("duplicate") || ex.Message.Contains("unique"))
                    return BadRequest(new { success = false, message = "Email already exists" });

                return StatusCode(500, new { success = false, message = "Error creating agent" });
            }
        }

        /// <summary>
        /// Update delivery agent details
        /// </summary>
        [HttpPut("admin/agents/{id}")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> UpdateDeliveryAgent(Guid id, [FromBody] UpdateDeliveryAgentDto dto)
        {
            try
            {
                var success = await _deliveryService.UpdateDeliveryAgentAsync(id, dto);

                if (!success)
                    return NotFound(new { success = false, message = "Delivery agent not found" });

                return Ok(new { success = true, message = "Delivery agent updated successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating delivery agent");
                return StatusCode(500, new { success = false, message = "Error updating agent" });
            }
        }

        /// <summary>
        /// Deactivate a delivery agent
        /// </summary>
        [HttpDelete("admin/agents/{id}")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> DeactivateDeliveryAgent(Guid id)
        {
            try
            {
                var success = await _deliveryService.DeactivateDeliveryAgentAsync(id);

                if (!success)
                    return NotFound(new { success = false, message = "Delivery agent not found" });

                return Ok(new { success = true, message = "Delivery agent deactivated successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error deactivating delivery agent");
                return StatusCode(500, new { success = false, message = "Error deactivating agent" });
            }
        }

        /// <summary>
        /// Get proof of delivery for an order
        /// </summary>
        [HttpGet("admin/orders/{orderId}/proof")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> GetProofOfDelivery(Guid orderId)
        {
            try
            {
                var proof = await _deliveryService.GetProofOfDeliveryAsync(orderId);

                if (proof == null)
                    return NotFound(new { success = false, message = "Proof of delivery not found" });

                return Ok(new { success = true, data = proof });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting proof of delivery");
                return StatusCode(500, new { success = false, message = "Error loading proof of delivery" });
            }
        }

        /// <summary>
        /// Get delivery history for an order (admin view)
        /// </summary>
        [HttpGet("admin/orders/{orderId}/history")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> GetOrderDeliveryHistory(Guid orderId)
        {
            try
            {
                var history = await _deliveryService.GetStatusHistoryByOrderAsync(orderId);
                return Ok(new { success = true, data = history });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting order delivery history");
                return StatusCode(500, new { success = false, message = "Error loading history" });
            }
        }

        /// <summary>
        /// Get status history for an assignment (admin view)
        /// </summary>
        [HttpGet("admin/assignments/{id}/history")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> GetAssignmentHistoryAdmin(Guid id)
        {
            try
            {
                var history = await _deliveryService.GetStatusHistoryAsync(id);
                return Ok(new { success = true, data = history });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting assignment history");
                return StatusCode(500, new { success = false, message = "Error loading history" });
            }
        }

        // =====================================================
        // PUBLIC ENDPOINTS
        // =====================================================

        /// <summary>
        /// Get delivery tracking for an order (public endpoint for customers)
        /// </summary>
        [HttpGet("orders/{orderId}/tracking")]
        public async Task<IActionResult> GetOrderTracking(Guid orderId)
        {
            try
            {
                var history = await _deliveryService.GetStatusHistoryByOrderAsync(orderId);
                var assignment = await _deliveryService.GetAssignmentByOrderIdAsync(orderId);

                return Ok(new
                {
                    success = true,
                    data = new
                    {
                        currentStatus = assignment?.Status,
                        agentName = assignment?.DeliveryAgentName,
                        agentPhone = assignment?.DeliveryAgentPhone,
                        estimatedDelivery = assignment?.EstimatedDeliveryDate,
                        history = history.Select(h => new
                        {
                            h.NewStatus,
                            h.Notes,
                            h.CreatedAt,
                            h.TimeAgo
                        })
                    }
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting order tracking");
                return StatusCode(500, new { success = false, message = "Error loading tracking information" });
            }
        }

        /// <summary>
        /// Get available delivery statuses (for dropdowns)
        /// </summary>
        [HttpGet("statuses")]
        public IActionResult GetDeliveryStatuses()
        {
            return Ok(new
            {
                success = true,
                data = new
                {
                    allStatuses = DeliveryStatus.AllStatuses,
                    activeStatuses = DeliveryStatus.ActiveStatuses,
                    completedStatuses = DeliveryStatus.CompletedStatuses,
                    priorities = DeliveryPriority.AllPriorities
                }
            });
        }

        // =====================================================
        // EARNINGS ENDPOINTS
        // =====================================================

        /// <summary>
        /// Get current earning settings
        /// </summary>
        [HttpGet("admin/earnings/settings")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> GetEarningSettings()
        {
            try
            {
                var settings = await _deliveryService.GetEarningSettingsAsync();
                return Ok(new { success = true, data = settings });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting earning settings");
                return StatusCode(500, new { success = false, message = "Error loading earning settings" });
            }
        }

        /// <summary>
        /// Update earning settings
        /// </summary>
        [HttpPut("admin/earnings/settings")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> UpdateEarningSettings([FromBody] UpdateEarningSettingDto dto)
        {
            try
            {
                var adminId = (Guid)HttpContext.Items["UserId"]!;

                if (dto.EarningPerDelivery < 0 || dto.BonusForCOD < 0)
                    return BadRequest(new { success = false, message = "Earning values cannot be negative" });

                if (dto.MinimumEarning > dto.MaximumEarning)
                    return BadRequest(new { success = false, message = "Minimum earning cannot be greater than maximum earning" });

                var success = await _deliveryService.UpdateEarningSettingsAsync(dto, adminId);
                return Ok(new { success = true, message = "Earning settings updated successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating earning settings");
                return StatusCode(500, new { success = false, message = "Error updating earning settings" });
            }
        }

        /// <summary>
        /// Get all agents' earnings overview
        /// </summary>
        [HttpGet("admin/earnings/agents")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> GetAllAgentsEarnings()
        {
            try
            {
                var earnings = await _deliveryService.GetAllAgentsEarningsAsync();
                return Ok(new { success = true, data = earnings });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting agents earnings");
                return StatusCode(500, new { success = false, message = "Error loading agents earnings" });
            }
        }

        /// <summary>
        /// Get specific agent's earnings history (admin)
        /// </summary>
        [HttpGet("admin/earnings/agents/{agentId}")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> GetAgentEarningsHistory(Guid agentId, [FromQuery] DateTime? fromDate, [FromQuery] DateTime? toDate)
        {
            try
            {
                var earnings = await _deliveryService.GetAgentEarningsHistoryAsync(agentId, fromDate, toDate);
                return Ok(new { success = true, data = earnings });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting agent earnings history");
                return StatusCode(500, new { success = false, message = "Error loading earnings history" });
            }
        }

        /// <summary>
        /// Mark earnings as paid
        /// </summary>
        [HttpPost("admin/earnings/pay")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> MarkEarningsAsPaid([FromBody] MarkEarningsPaidDto dto)
        {
            try
            {
                var adminId = (Guid)HttpContext.Items["UserId"]!;
                var success = await _deliveryService.MarkEarningsAsPaidAsync(dto, adminId);
                return Ok(new { success = true, message = "Earnings marked as paid successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error marking earnings as paid");
                return StatusCode(500, new { success = false, message = "Error processing payment" });
            }
        }

        /// <summary>
        /// Get agent's own earnings summary
        /// </summary>
        [HttpGet("agent/earnings")]
        [RoleAuthorization("DeliveryAgent")]
        public async Task<IActionResult> GetMyEarningsSummary()
        {
            try
            {
                var agentId = (Guid)HttpContext.Items["UserId"]!;
                var earnings = await _deliveryService.GetAgentEarningsSummaryAsync(agentId);
                return Ok(new { success = true, data = earnings });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting earnings summary");
                return StatusCode(500, new { success = false, message = "Error loading earnings" });
            }
        }

        /// <summary>
        /// Get agent's own earnings history
        /// </summary>
        [HttpGet("agent/earnings/history")]
        [RoleAuthorization("DeliveryAgent")]
        public async Task<IActionResult> GetMyEarningsHistory([FromQuery] DateTime? fromDate, [FromQuery] DateTime? toDate)
        {
            try
            {
                var agentId = (Guid)HttpContext.Items["UserId"]!;
                var earnings = await _deliveryService.GetAgentEarningsHistoryAsync(agentId, fromDate, toDate);
                return Ok(new { success = true, data = earnings });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting earnings history");
                return StatusCode(500, new { success = false, message = "Error loading earnings history" });
            }
        }

        // =====================================================
        // EARNING CLAIMS ENDPOINTS - AGENT
        // =====================================================

        /// <summary>
        /// Get agent's unclaimed earnings
        /// </summary>
        [HttpGet("agent/earnings/unclaimed")]
        [RoleAuthorization("DeliveryAgent")]
        public async Task<IActionResult> GetMyUnclaimedEarnings()
        {
            try
            {
                var agentId = (Guid)HttpContext.Items["UserId"]!;
                var earnings = await _deliveryService.GetUnclaimedEarningsAsync(agentId);
                return Ok(new { success = true, data = earnings });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting unclaimed earnings");
                return StatusCode(500, new { success = false, message = "Error loading unclaimed earnings" });
            }
        }

        /// <summary>
        /// Get agent's claims
        /// </summary>
        [HttpGet("agent/claims")]
        [RoleAuthorization("DeliveryAgent")]
        public async Task<IActionResult> GetMyClaims()
        {
            try
            {
                var agentId = (Guid)HttpContext.Items["UserId"]!;
                var claims = await _deliveryService.GetClaimsByAgentAsync(agentId);
                return Ok(new { success = true, data = claims });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting agent claims");
                return StatusCode(500, new { success = false, message = "Error loading claims" });
            }
        }

        /// <summary>
        /// Create a new earning claim
        /// </summary>
        [HttpPost("agent/claims")]
        [RoleAuthorization("DeliveryAgent")]
        public async Task<IActionResult> CreateClaim([FromBody] CreateEarningClaimDto dto)
        {
            try
            {
                var agentId = (Guid)HttpContext.Items["UserId"]!;
                var claimId = await _deliveryService.CreateClaimAsync(agentId, dto);
                return Ok(new { success = true, data = new { claimId }, message = "Claim submitted successfully" });
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { success = false, message = ex.Message });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error creating claim");
                return StatusCode(500, new { success = false, message = "Error creating claim" });
            }
        }

        /// <summary>
        /// Cancel a pending claim
        /// </summary>
        [HttpPost("agent/claims/{id}/cancel")]
        [RoleAuthorization("DeliveryAgent")]
        public async Task<IActionResult> CancelMyClaim(Guid id)
        {
            try
            {
                var agentId = (Guid)HttpContext.Items["UserId"]!;
                await _deliveryService.CancelClaimAsync(id, agentId);
                return Ok(new { success = true, message = "Claim cancelled successfully" });
            }
            catch (KeyNotFoundException)
            {
                return NotFound(new { success = false, message = "Claim not found" });
            }
            catch (UnauthorizedAccessException ex)
            {
                return BadRequest(new { success = false, message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { success = false, message = ex.Message });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error cancelling claim");
                return StatusCode(500, new { success = false, message = "Error cancelling claim" });
            }
        }

        /// <summary>
        /// Get agent's payment details
        /// </summary>
        [HttpGet("agent/payment-details")]
        [RoleAuthorization("DeliveryAgent")]
        public async Task<IActionResult> GetMyPaymentDetails()
        {
            try
            {
                var agentId = (Guid)HttpContext.Items["UserId"]!;
                var details = await _deliveryService.GetAgentPaymentDetailsAsync(agentId);
                return Ok(new { success = true, data = details });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting payment details");
                return StatusCode(500, new { success = false, message = "Error loading payment details" });
            }
        }

        /// <summary>
        /// Update agent's payment details
        /// </summary>
        [HttpPut("agent/payment-details")]
        [RoleAuthorization("DeliveryAgent")]
        public async Task<IActionResult> UpdateMyPaymentDetails([FromBody] UpdateAgentPaymentDetailsDto dto)
        {
            try
            {
                var agentId = (Guid)HttpContext.Items["UserId"]!;

                if (string.IsNullOrEmpty(dto.PaymentMethod))
                    return BadRequest(new { success = false, message = "Payment method is required" });

                // Validate based on payment method
                if (dto.PaymentMethod == "UPI" && string.IsNullOrEmpty(dto.UPIId))
                    return BadRequest(new { success = false, message = "UPI ID is required for UPI payment method" });

                if (dto.PaymentMethod == "Bank" && (string.IsNullOrEmpty(dto.BankAccountNumber) || string.IsNullOrEmpty(dto.BankIFSC)))
                    return BadRequest(new { success = false, message = "Bank account number and IFSC are required for Bank payment method" });

                await _deliveryService.UpdateAgentPaymentDetailsAsync(agentId, dto);
                return Ok(new { success = true, message = "Payment details updated successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating payment details");
                return StatusCode(500, new { success = false, message = "Error updating payment details" });
            }
        }

        // =====================================================
        // EARNING CLAIMS ENDPOINTS - ADMIN
        // =====================================================

        /// <summary>
        /// Get claims overview for admin dashboard
        /// </summary>
        [HttpGet("admin/claims/overview")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> GetClaimsOverview()
        {
            try
            {
                var overview = await _deliveryService.GetClaimsOverviewAsync();
                return Ok(new { success = true, data = overview });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting claims overview");
                return StatusCode(500, new { success = false, message = "Error loading claims overview" });
            }
        }

        /// <summary>
        /// Get all claims with optional status filter
        /// </summary>
        [HttpGet("admin/claims")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> GetAllClaims([FromQuery] string? status = null)
        {
            try
            {
                var claims = await _deliveryService.GetAllClaimsAsync(status);
                return Ok(new { success = true, data = claims });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting claims");
                return StatusCode(500, new { success = false, message = "Error loading claims" });
            }
        }

        /// <summary>
        /// Get specific claim details
        /// </summary>
        [HttpGet("admin/claims/{id}")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> GetClaimDetails(Guid id)
        {
            try
            {
                var claim = await _deliveryService.GetClaimByIdAsync(id);
                if (claim == null)
                    return NotFound(new { success = false, message = "Claim not found" });
                return Ok(new { success = true, data = claim });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting claim details");
                return StatusCode(500, new { success = false, message = "Error loading claim details" });
            }
        }

        /// <summary>
        /// Get claim status history
        /// </summary>
        [HttpGet("admin/claims/{id}/history")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> GetClaimHistory(Guid id)
        {
            try
            {
                var history = await _deliveryService.GetClaimHistoryAsync(id);
                return Ok(new { success = true, data = history });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting claim history");
                return StatusCode(500, new { success = false, message = "Error loading claim history" });
            }
        }

        /// <summary>
        /// Approve or reject a claim
        /// </summary>
        [HttpPost("admin/claims/{id}/process")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> ProcessClaim(Guid id, [FromBody] ProcessClaimDto dto)
        {
            try
            {
                var adminId = (Guid)HttpContext.Items["UserId"]!;

                if (dto.Action != "Approve" && dto.Action != "Reject")
                    return BadRequest(new { success = false, message = "Action must be 'Approve' or 'Reject'" });

                if (dto.Action == "Reject" && string.IsNullOrEmpty(dto.RejectionReason))
                    return BadRequest(new { success = false, message = "Rejection reason is required" });

                await _deliveryService.ProcessClaimAsync(id, dto, adminId);
                return Ok(new { success = true, message = $"Claim {dto.Action.ToLower()}d successfully" });
            }
            catch (KeyNotFoundException)
            {
                return NotFound(new { success = false, message = "Claim not found" });
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { success = false, message = ex.Message });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error processing claim");
                return StatusCode(500, new { success = false, message = "Error processing claim" });
            }
        }

        // =====================================================
        // EARNING CLAIMS ENDPOINTS - ACCOUNTS
        // =====================================================

        /// <summary>
        /// Start processing a claim payment
        /// </summary>
        [HttpPost("accounts/claims/{id}/start-processing")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> StartProcessingClaim(Guid id)
        {
            try
            {
                var userId = (Guid)HttpContext.Items["UserId"]!;
                await _deliveryService.StartProcessingClaimAsync(id, userId);
                return Ok(new { success = true, message = "Payment processing started" });
            }
            catch (KeyNotFoundException)
            {
                return NotFound(new { success = false, message = "Claim not found" });
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { success = false, message = ex.Message });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error starting claim processing");
                return StatusCode(500, new { success = false, message = "Error starting payment processing" });
            }
        }

        /// <summary>
        /// Complete payment for a claim
        /// </summary>
        [HttpPost("accounts/claims/{id}/complete-payment")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> CompletePayment(Guid id, [FromBody] ProcessPaymentDto dto)
        {
            try
            {
                var userId = (Guid)HttpContext.Items["UserId"]!;

                if (string.IsNullOrEmpty(dto.PaymentMethod))
                    return BadRequest(new { success = false, message = "Payment method is required" });

                await _deliveryService.CompletePaymentAsync(id, dto, userId);
                return Ok(new { success = true, message = "Payment completed successfully" });
            }
            catch (KeyNotFoundException)
            {
                return NotFound(new { success = false, message = "Claim not found" });
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { success = false, message = ex.Message });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error completing payment");
                return StatusCode(500, new { success = false, message = "Error completing payment" });
            }
        }

        /// <summary>
        /// Get agent's payment details (for accounts to see)
        /// </summary>
        [HttpGet("accounts/agents/{agentId}/payment-details")]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> GetAgentPaymentDetails(Guid agentId)
        {
            try
            {
                var details = await _deliveryService.GetAgentPaymentDetailsAsync(agentId);
                if (details == null)
                    return NotFound(new { success = false, message = "Agent not found" });
                return Ok(new { success = true, data = details });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting agent payment details");
                return StatusCode(500, new { success = false, message = "Error loading payment details" });
            }
        }
    }
}
