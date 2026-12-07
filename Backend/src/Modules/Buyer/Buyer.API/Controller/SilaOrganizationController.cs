using Buyer.Application.Features.Shared;
using Buyer.Domain.Dtos;
using Microsoft.AspNetCore.Mvc;
using SharedKernel.Attributes;
using SharedKernel.Controllers;
using SharedKernel.Dto;
using SharedKernel.LoggerServices;
using Swashbuckle.AspNetCore.Annotations;

namespace Buyer.API.Controllers
{
    /// <summary>
    /// Location Master 2.1: plants of a company code, location type templates, categories and business units, intelligent
    /// defaults, the User Master lookup, change impact, the migration remediation report and the type recommendations.
    /// </summary>
    [ApiController]
    public class SilaOrganizationController : BaseController
    {
        private readonly ISilaOrganizationService _service;
        private readonly ILoggerManager _logger;

        public SilaOrganizationController(ISilaOrganizationService service, ILoggerManager logger)
        {
            _service = service;
            _logger = logger;
        }

        [HttpGet]
        [Route("api/v1/buyer/sila/location-types")]
        [ApiAuthorization(Name = "VIEW_SILA_INVENTORY")]
        [SwaggerOperation("GetSilaLocationTypes")]
        [SwaggerResponse(200, type: typeof(List<SilaLocationTypeTemplateDto>))]
        public async Task<IActionResult> LocationTypes(CancellationToken cancellationToken)
            => Ok(await _service.GetLocationTypesAsync(GetOrganizationId(), cancellationToken));

        [HttpPut]
        [Route("api/v1/buyer/sila/location-types/{code}")]
        [ApiAuthorization(Name = "MANAGE_SILA_MASTER_DATA")]
        [SwaggerOperation("UpdateSilaLocationType")]
        [SwaggerResponse(200, type: typeof(SilaLocationTypeTemplateDto))]
        public async Task<IActionResult> UpdateLocationType([FromRoute] string code, [FromBody] SilaLocationTypeTemplateDto request, CancellationToken cancellationToken)
            => Ok(await _service.UpdateLocationTypeAsync(GetOrganizationId(), code, request, cancellationToken));

        [HttpPost]
        [Route("api/v1/buyer/sila/locations/{locationId}/activate")]
        [ApiAuthorization(Name = "MANAGE_SILA_LOCATION")]
        [SwaggerOperation("ActivateSilaLocation")]
        [SwaggerResponse(200, type: typeof(SuccessResponseDto))]
        public async Task<IActionResult> ActivateLocation([FromRoute] Guid locationId, CancellationToken cancellationToken)
        {
            await _service.ActivateLocationAsync(GetOrganizationId(), locationId, cancellationToken);
            return Ok(new SuccessResponseDto { Id = locationId.ToString(), StatusCode = 200, Message = "Success", Description = "Location activated." });
        }

        [HttpGet]
        [Route("api/v1/buyer/sila/location-lookups/{kind}")]
        [ApiAuthorization(Name = "VIEW_SILA_INVENTORY")]
        [SwaggerOperation("GetSilaLocationLookups")]
        [SwaggerResponse(200, type: typeof(List<SilaLocationLookupDto>))]
        public async Task<IActionResult> Lookups([FromRoute] string kind, CancellationToken cancellationToken)
            => Ok(await _service.GetLookupsAsync(GetOrganizationId(), kind, cancellationToken));

        [HttpPost]
        [Route("api/v1/buyer/sila/location-lookups/{kind}")]
        [ApiAuthorization(Name = "MANAGE_SILA_MASTER_DATA")]
        [SwaggerOperation("CreateSilaLocationLookup")]
        [SwaggerResponse(200, type: typeof(SilaLocationLookupDto))]
        public async Task<IActionResult> CreateLookup([FromRoute] string kind, [FromBody] SilaLocationLookupWriteDto request, CancellationToken cancellationToken)
            => Ok(await _service.CreateLookupAsync(GetOrganizationId(), kind, request, cancellationToken));

        [HttpGet]
        [Route("api/v1/buyer/sila/plants")]
        [ApiAuthorization(Name = "VIEW_SILA_INVENTORY")]
        [SwaggerOperation("GetSilaPlants")]
        [SwaggerResponse(200, type: typeof(List<SilaPlantDto>))]
        public async Task<IActionResult> Plants(
            [FromQuery] Guid? companyCodeId, [FromQuery] string? search, [FromQuery] string? status, CancellationToken cancellationToken)
            => Ok(await _service.GetPlantsAsync(GetOrganizationId(), companyCodeId, search, status, cancellationToken));

        [HttpPost]
        [Route("api/v1/buyer/sila/company-codes/{companyCodeId:guid}/plants")]
        [ApiAuthorization(Name = "MANAGE_SILA_MASTER_DATA")]
        [SwaggerOperation("CreateSilaPlant")]
        [SwaggerResponse(200, type: typeof(SilaPlantDto))]
        public async Task<IActionResult> CreatePlant([FromRoute] Guid companyCodeId, [FromBody] SilaPlantWriteDto request, CancellationToken cancellationToken)
            => Ok(await _service.CreatePlantAsync(GetOrganizationId(), GetUserId(), companyCodeId, request, cancellationToken));

        [HttpPut]
        [Route("api/v1/buyer/sila/plants/{plantId:guid}")]
        [ApiAuthorization(Name = "MANAGE_SILA_MASTER_DATA")]
        [SwaggerOperation("UpdateSilaPlant")]
        [SwaggerResponse(200, type: typeof(SilaPlantDto))]
        public async Task<IActionResult> UpdatePlant([FromRoute] Guid plantId, [FromBody] SilaPlantWriteDto request, CancellationToken cancellationToken)
            => Ok(await _service.UpdatePlantAsync(GetOrganizationId(), GetUserId(), plantId, request, cancellationToken));

        [HttpPost]
        [Route("api/v1/buyer/sila/plants/{plantId:guid}/activate")]
        [ApiAuthorization(Name = "MANAGE_SILA_MASTER_DATA")]
        [SwaggerOperation("ActivateSilaPlant")]
        [SwaggerResponse(200, type: typeof(SilaPlantDto))]
        public async Task<IActionResult> ActivatePlant([FromRoute] Guid plantId, CancellationToken cancellationToken)
            => Ok(await _service.SetPlantStatusAsync(GetOrganizationId(), GetUserId(), plantId, true, cancellationToken));

        [HttpPost]
        [Route("api/v1/buyer/sila/plants/{plantId:guid}/deactivate")]
        [ApiAuthorization(Name = "MANAGE_SILA_MASTER_DATA")]
        [SwaggerOperation("DeactivateSilaPlant")]
        [SwaggerResponse(200, type: typeof(SilaPlantDto))]
        public async Task<IActionResult> DeactivatePlant([FromRoute] Guid plantId, CancellationToken cancellationToken)
            => Ok(await _service.SetPlantStatusAsync(GetOrganizationId(), GetUserId(), plantId, false, cancellationToken));

        [HttpGet]
        [Route("api/v1/buyer/sila/plants/{plantId:guid}/history")]
        [ApiAuthorization(Name = "VIEW_SILA_INVENTORY")]
        [SwaggerOperation("GetSilaPlantHistory")]
        [SwaggerResponse(200, type: typeof(List<string>))]
        public async Task<IActionResult> PlantHistory([FromRoute] Guid plantId, CancellationToken cancellationToken)
            => Ok(await _service.GetPlantHistoryAsync(GetOrganizationId(), plantId, cancellationToken));

        [HttpGet]
        [Route("api/v1/buyer/sila/plants/{plantId:guid}/storage-locations")]
        [ApiAuthorization(Name = "VIEW_SILA_INVENTORY")]
        [SwaggerOperation("GetSilaPlantStorageLocations")]
        [SwaggerResponse(200, type: typeof(List<string>))]
        public async Task<IActionResult> StorageLocations([FromRoute] Guid plantId, CancellationToken cancellationToken)
            => Ok(await _service.GetStorageLocationsAsync(GetOrganizationId(), plantId, cancellationToken));

        [HttpPost]
        [Route("api/v1/buyer/sila/plants/{plantId:guid}/storage-locations")]
        [ApiAuthorization(Name = "MANAGE_SILA_MASTER_DATA")]
        [SwaggerOperation("CreateSilaPlantStorageLocation")]
        [SwaggerResponse(200, type: typeof(string))]
        public async Task<IActionResult> CreateStorageLocation([FromRoute] Guid plantId, [FromBody] SilaPlantStorageLocationWriteDto request, CancellationToken cancellationToken)
            => Ok(await _service.CreateStorageLocationAsync(GetOrganizationId(), plantId, request, cancellationToken));

        [HttpPost]
        [Route("api/v1/buyer/sila/locations/defaults")]
        [ApiAuthorization(Name = "VIEW_SILA_INVENTORY")]
        [SwaggerOperation("GetSilaLocationDefaults")]
        [SwaggerResponse(200, type: typeof(SilaOrganizationDefaultsDto))]
        public async Task<IActionResult> Defaults([FromBody] SilaOrganizationDefaultsRequestDto request, CancellationToken cancellationToken)
            => Ok(await _service.GetDefaultsAsync(GetOrganizationId(), request, cancellationToken));

        [HttpGet]
        [Route("api/v1/buyer/sila/location-users")]
        [ApiAuthorization(Name = "VIEW_SILA_INVENTORY")]
        [SwaggerOperation("SearchSilaLocationUsers")]
        [SwaggerResponse(200, type: typeof(List<SilaUserLookupDto>))]
        public async Task<IActionResult> Users([FromQuery] string? search, [FromQuery] string? ids, [FromQuery] int limit = 25, CancellationToken cancellationToken = default)
        {
            List<Guid>? idList = string.IsNullOrWhiteSpace(ids)
                ? null
                : ids.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).Where(x => Guid.TryParse(x, out _)).Select(Guid.Parse).ToList();
            return Ok(await _service.GetUsersAsync(GetOrganizationId(), search, idList, limit, cancellationToken));
        }

        [HttpGet]
        [Route("api/v1/buyer/sila/organization/impact")]
        [ApiAuthorization(Name = "VIEW_SILA_INVENTORY")]
        [SwaggerOperation("GetSilaOrganizationImpact")]
        [SwaggerResponse(200, type: typeof(SilaOrganizationImpactDto))]
        public async Task<IActionResult> Impact(
            [FromQuery] string subject, [FromQuery] Guid? locationId, [FromQuery] Guid? propertyId, [FromQuery] Guid? plantId, [FromQuery] string? newCode,
            CancellationToken cancellationToken)
            => Ok(await _service.GetImpactAsync(GetOrganizationId(), subject, locationId, propertyId, plantId, newCode, cancellationToken));

        [HttpGet]
        [Route("api/v1/buyer/sila/organization/remediation")]
        [ApiAuthorization(Name = "MANAGE_SILA_MASTER_DATA")]
        [SwaggerOperation("GetSilaOrganizationRemediation")]
        [SwaggerResponse(200, type: typeof(SilaOrganizationRemediationDto))]
        public async Task<IActionResult> Remediation(CancellationToken cancellationToken)
            => Ok(await _service.GetRemediationAsync(GetOrganizationId(), cancellationToken));

        [HttpGet]
        [Route("api/v1/buyer/sila/location-types/{code}/recommendations")]
        [ApiAuthorization(Name = "VIEW_SILA_INVENTORY")]
        [SwaggerOperation("GetSilaLocationTypeRecommendations")]
        [SwaggerResponse(200, type: typeof(List<SilaLocationRecommendationDto>))]
        public async Task<IActionResult> Recommendations([FromRoute] string code, CancellationToken cancellationToken)
            => Ok(await _service.GetRecommendationsAsync(GetOrganizationId(), code, cancellationToken));
    }
}
