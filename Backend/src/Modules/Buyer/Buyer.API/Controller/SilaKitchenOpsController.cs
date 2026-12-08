using Buyer.Application.Features.Commands.EvaluateSilaKitchenShortage;
using Buyer.Application.Features.Commands.SaveSilaKitchenOpsPolicy;
using Buyer.Application.Features.Queries.GetSilaKitchenOpsPolicy;
using Buyer.Domain.Dtos;
using MediatR;
using Microsoft.AspNetCore.Mvc;
using SharedKernel.Attributes;
using SharedKernel.Controllers;
using SharedKernel.LoggerServices;
using Swashbuckle.AspNetCore.Annotations;

namespace Buyer.API.Controllers
{
    /// <summary>Location kitchen operations policy and automatic Material Shortage Enquiry evaluation.</summary>
    [ApiController]
    public class SilaKitchenOpsController : BaseController
    {
        private readonly IMediator _mediator;
        private readonly ILoggerManager _logger;

        public SilaKitchenOpsController(IMediator mediator, ILoggerManager logger)
        {
            _mediator = mediator;
            _logger = logger;
        }

        [HttpGet]
        [Route("api/v1/buyer/sila/locations/{locationId:guid}/kitchen-ops-policy")]
        [ApiAuthorization(Name = "VIEW_SILA_INVENTORY")]
        [SwaggerOperation("GetSilaKitchenOpsPolicy")]
        [SwaggerResponse(200, type: typeof(SilaKitchenOpsPolicyDto))]
        public async Task<IActionResult> GetPolicy([FromRoute] Guid locationId)
        {
            SilaKitchenOpsPolicyDto result = await _mediator.Send(new GetSilaKitchenOpsPolicyQuery
            {
                OrganizationId = GetOrganizationId(),
                UserId = GetUserId(),
                RoleId = GetRoleId(),
                LocationId = locationId
            });
            return Ok(result);
        }

        [HttpPut]
        [Route("api/v1/buyer/sila/locations/{locationId:guid}/kitchen-ops-policy")]
        [ApiAuthorization(Name = "MANAGE_SILA_LOCATION")]
        [SwaggerOperation("SaveSilaKitchenOpsPolicy")]
        [SwaggerResponse(200, type: typeof(SilaKitchenOpsPolicyDto))]
        public async Task<IActionResult> SavePolicy([FromRoute] Guid locationId, [FromBody] SilaKitchenOpsPolicyWriteDto request)
        {
            _logger.LogDebug($"Saving kitchen ops policy. LocationId={locationId}");
            SilaKitchenOpsPolicyDto result = await _mediator.Send(new SaveSilaKitchenOpsPolicyCommand
            {
                OrganizationId = GetOrganizationId(),
                UserId = GetUserId(),
                RoleId = GetRoleId(),
                LocationId = locationId,
                Request = request
            });
            return Ok(result);
        }

        [HttpPost]
        [Route("api/v1/buyer/sila/kitchen-shortage/evaluate")]
        [ApiAuthorization(Name = "VIEW_SILA_INVENTORY")]
        [SwaggerOperation("EvaluateSilaKitchenShortage")]
        [SwaggerResponse(200, type: typeof(SilaKitchenShortageEvaluateResultDto))]
        public async Task<IActionResult> Evaluate([FromBody] SilaKitchenShortageEvaluateRequestDto request)
        {
            _logger.LogDebug(
                $"Evaluating kitchen shortage. LocationId={request.LocationId}, Material={request.MaterialCode}, Trigger={request.TriggerSource}");
            SilaKitchenShortageEvaluateResultDto result = await _mediator.Send(new EvaluateSilaKitchenShortageCommand
            {
                OrganizationId = GetOrganizationId(),
                UserId = GetUserId(),
                RoleId = GetRoleId(),
                Request = request
            });
            return Ok(result);
        }
    }
}
