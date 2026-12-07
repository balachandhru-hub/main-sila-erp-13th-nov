using Buyer.Application.Features.Queries.GetSilaLocationConfigurations;
using Buyer.Application.Features.Queries.GetSilaLocationCostCenterPreview;
using Buyer.Domain.Dtos;
using MediatR;
using Microsoft.AspNetCore.Mvc;
using SharedKernel.Attributes;
using SharedKernel.Controllers;
using SharedKernel.LoggerServices;
using Swashbuckle.AspNetCore.Annotations;

namespace Buyer.API.Controllers
{
    /// <summary>Location Master 2.0: effective capabilities, readiness and the Goods Issue cost center preview of locations.</summary>
    [ApiController]
    public class SilaLocationConfigurationController : BaseController
    {
        private readonly IMediator _mediator;
        private readonly ILoggerManager _logger;

        public SilaLocationConfigurationController(IMediator mediator, ILoggerManager logger)
        {
            _mediator = mediator;
            _logger = logger;
        }

        [HttpGet]
        [Route("api/v1/buyer/sila/locations/configuration")]
        [ApiAuthorization(Name = "VIEW_SILA_INVENTORY")]
        [SwaggerOperation("GetSilaLocationConfigurations")]
        [SwaggerResponse(200, type: typeof(List<SilaLocationConfigurationDto>))]
        public async Task<IActionResult> Configurations([FromQuery] string? status = null)
        {
            _logger.LogDebug($"Fetching location configuration. Status: {status}");
            List<SilaLocationConfigurationDto> result = await _mediator.Send(new GetSilaLocationConfigurationsQuery
            {
                OrganizationId = GetOrganizationId(),
                Status = status
            });
            _logger.LogDebug($"Location configuration fetched. Count: {result.Count}");
            return Ok(result);
        }

        [HttpGet]
        [Route("api/v1/buyer/sila/locations/{locationId}/goods-issue-cost-center")]
        [ApiAuthorization(Name = "VIEW_SILA_INVENTORY")]
        [SwaggerOperation("GetSilaLocationCostCenterPreview")]
        [SwaggerResponse(200, type: typeof(SilaLocationCostCenterPreviewDto))]
        public async Task<IActionResult> CostCenterPreview([FromRoute] Guid locationId)
        {
            _logger.LogDebug($"Previewing the Goods Issue cost center. LocationId: {locationId}");
            SilaLocationCostCenterPreviewDto result = await _mediator.Send(new GetSilaLocationCostCenterPreviewQuery
            {
                OrganizationId = GetOrganizationId(),
                LocationId = locationId
            });
            return Ok(result);
        }
    }
}
