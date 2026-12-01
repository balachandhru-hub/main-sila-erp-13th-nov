using Buyer.Application.Features.Commands.SilaIngredientSwap;
using Buyer.Domain.Dtos;
using MediatR;
using Microsoft.AspNetCore.Mvc;
using SharedKernel.Attributes;
using SharedKernel.Controllers;
using SharedKernel.Dto;
using SharedKernel.LoggerServices;
using Swashbuckle.AspNetCore.Annotations;

namespace Buyer.API.Controllers
{
    /// <summary>
    /// Smart Ingredient Swap: Quick Swap preview/apply, AI/deterministic recommendations, bulk swap,
    /// approved substitution rules, swap history, location settings, and Ingredient Intelligence.
    /// </summary>
    [ApiController]
    public class SilaIngredientSwapController : BaseController
    {
        private readonly IMediator _mediator;
        private readonly ILoggerManager _logger;

        public SilaIngredientSwapController(IMediator mediator, ILoggerManager logger)
        {
            _mediator = mediator;
            _logger = logger;
        }

        [HttpGet]
        [Route("api/v1/buyer/sila/ingredient-swap/recipes/{recipeId}/ingredients")]
        [ApiAuthorization(Name = "VIEW_SILA_RECIPE")]
        [SwaggerOperation("GetSilaSwapIngredients")]
        [SwaggerResponse(200, type: typeof(List<SilaSwapIngredientLineDto>))]
        public async Task<IActionResult> Ingredients([FromRoute] Guid recipeId, [FromQuery] Guid? propertyId, [FromQuery] Guid? locationId)
        {
            return Ok(await _mediator.Send(new GetSilaSwapIngredientsQuery
            {
                OrganizationId = GetOrganizationId(),
                RecipeId = recipeId,
                PropertyId = propertyId,
                LocationId = locationId
            }));
        }

        [HttpPost]
        [Route("api/v1/buyer/sila/ingredient-swap/recommend")]
        [ApiAuthorization(Name = "VIEW_SILA_RECIPE")]
        [SwaggerOperation("RecommendSilaIngredientSwap")]
        [SwaggerResponse(200, type: typeof(List<SilaSwapRecommendationDto>))]
        public async Task<IActionResult> Recommend([FromBody] SilaSwapRecommendRequestDto request)
        {
            return Ok(await _mediator.Send(new RecommendSilaIngredientSwapQuery
            {
                OrganizationId = GetOrganizationId(),
                Request = request ?? new SilaSwapRecommendRequestDto()
            }));
        }

        [HttpPost]
        [Route("api/v1/buyer/sila/ingredient-swap/preview")]
        [ApiAuthorization(Name = "VIEW_SILA_RECIPE")]
        [SwaggerOperation("PreviewSilaIngredientSwap")]
        [SwaggerResponse(200, type: typeof(SilaSwapPreviewDto))]
        public async Task<IActionResult> Preview([FromBody] SilaSwapPreviewRequestDto request)
        {
            return Ok(await _mediator.Send(new PreviewSilaIngredientSwapQuery
            {
                OrganizationId = GetOrganizationId(),
                Request = request ?? new SilaSwapPreviewRequestDto()
            }));
        }

        [HttpPost]
        [Route("api/v1/buyer/sila/ingredient-swap/apply")]
        [ApiAuthorization(Name = "MANAGE_SILA_RECIPE")]
        [SwaggerOperation("ApplySilaIngredientSwap")]
        [SwaggerResponse(200, type: typeof(SilaSwapApplyResultDto))]
        public async Task<IActionResult> Apply([FromBody] SilaSwapPreviewRequestDto request)
        {
            _logger.LogInfo($"Applying ingredient swap. RecipeId: {request?.RecipeId}, UserId: {GetUserId()}");
            return Ok(await _mediator.Send(new ApplySilaIngredientSwapCommand
            {
                OrganizationId = GetOrganizationId(),
                UserId = GetUserId(),
                RoleId = GetRoleId(),
                Request = request ?? new SilaSwapPreviewRequestDto()
            }));
        }

        [HttpPost]
        [Route("api/v1/buyer/sila/ingredient-swap/bulk/preview")]
        [ApiAuthorization(Name = "VIEW_SILA_RECIPE")]
        [SwaggerOperation("PreviewSilaBulkIngredientSwap")]
        [SwaggerResponse(200, type: typeof(SilaBulkSwapPreviewDto))]
        public async Task<IActionResult> BulkPreview([FromBody] SilaBulkSwapRequestDto request)
        {
            return Ok(await _mediator.Send(new PreviewSilaBulkIngredientSwapQuery
            {
                OrganizationId = GetOrganizationId(),
                Request = request ?? new SilaBulkSwapRequestDto()
            }));
        }

        [HttpPost]
        [Route("api/v1/buyer/sila/ingredient-swap/bulk/apply")]
        [ApiAuthorization(Name = "MANAGE_SILA_RECIPE")]
        [SwaggerOperation("ApplySilaBulkIngredientSwap")]
        [SwaggerResponse(200, type: typeof(SilaBulkSwapApplyResultDto))]
        public async Task<IActionResult> BulkApply([FromBody] SilaBulkSwapRequestDto request)
        {
            return Ok(await _mediator.Send(new ApplySilaBulkIngredientSwapCommand
            {
                OrganizationId = GetOrganizationId(),
                UserId = GetUserId(),
                RoleId = GetRoleId(),
                Request = request ?? new SilaBulkSwapRequestDto()
            }));
        }

        [HttpGet]
        [Route("api/v1/buyer/sila/ingredient-swap/history")]
        [ApiAuthorization(Name = "VIEW_SILA_RECIPE")]
        [SwaggerOperation("GetSilaSwapHistory")]
        [SwaggerResponse(200, type: typeof(List<SilaSwapHistoryItemDto>))]
        public async Task<IActionResult> History([FromQuery] Guid? recipeId, [FromQuery] int limit = 50)
        {
            return Ok(await _mediator.Send(new GetSilaSwapHistoryQuery
            {
                OrganizationId = GetOrganizationId(),
                RecipeId = recipeId,
                Limit = limit
            }));
        }

        [HttpGet]
        [Route("api/v1/buyer/sila/ingredient-swap/intelligence")]
        [ApiAuthorization(Name = "VIEW_SILA_RECIPE")]
        [SwaggerOperation("GetSilaIngredientIntelligence")]
        [SwaggerResponse(200, type: typeof(SilaIngredientIntelligenceDto))]
        public async Task<IActionResult> Intelligence()
        {
            return Ok(await _mediator.Send(new GetSilaIngredientIntelligenceQuery
            {
                OrganizationId = GetOrganizationId(),
                UserId = GetUserId(),
                RoleId = GetRoleId()
            }));
        }

        [HttpGet]
        [Route("api/v1/buyer/sila/ingredient-swap/rules")]
        [ApiAuthorization(Name = "VIEW_SILA_RECIPE")]
        [SwaggerOperation("ListSilaApprovedSubstitutions")]
        [SwaggerResponse(200, type: typeof(List<SilaApprovedSubstitutionDto>))]
        public async Task<IActionResult> Rules([FromQuery] Guid? originalMaterialId)
        {
            return Ok(await _mediator.Send(new ListSilaApprovedSubstitutionsQuery
            {
                OrganizationId = GetOrganizationId(),
                OriginalMaterialId = originalMaterialId
            }));
        }

        [HttpPost]
        [Route("api/v1/buyer/sila/ingredient-swap/rules")]
        [ApiAuthorization(Name = "MANAGE_SILA_RECIPE")]
        [SwaggerOperation("UpsertSilaApprovedSubstitution")]
        [SwaggerResponse(200, type: typeof(SilaApprovedSubstitutionDto))]
        public async Task<IActionResult> UpsertRule([FromBody] SilaApprovedSubstitutionWriteDto request, [FromQuery] Guid? id)
        {
            return Ok(await _mediator.Send(new UpsertSilaApprovedSubstitutionCommand
            {
                OrganizationId = GetOrganizationId(),
                UserId = GetUserId(),
                Id = id,
                Request = request ?? new SilaApprovedSubstitutionWriteDto()
            }));
        }

        [HttpDelete]
        [Route("api/v1/buyer/sila/ingredient-swap/rules/{id}")]
        [ApiAuthorization(Name = "MANAGE_SILA_RECIPE")]
        [SwaggerOperation("DeleteSilaApprovedSubstitution")]
        [SwaggerResponse(200, type: typeof(SuccessResponseDto))]
        public async Task<IActionResult> DeleteRule([FromRoute] Guid id)
        {
            await _mediator.Send(new DeleteSilaApprovedSubstitutionCommand
            {
                OrganizationId = GetOrganizationId(),
                Id = id
            });
            return Ok(new SuccessResponseDto { Id = id.ToString(), Message = "Substitution rule deactivated." });
        }

        [HttpGet]
        [Route("api/v1/buyer/sila/ingredient-swap/settings")]
        [ApiAuthorization(Name = "VIEW_SILA_RECIPE")]
        [SwaggerOperation("GetSilaLocationSwapSettings")]
        [SwaggerResponse(200, type: typeof(SilaLocationSwapSettingsDto))]
        public async Task<IActionResult> Settings([FromQuery] Guid? locationId)
        {
            return Ok(await _mediator.Send(new GetSilaLocationSwapSettingsQuery
            {
                OrganizationId = GetOrganizationId(),
                LocationId = locationId
            }));
        }

        [HttpPut]
        [Route("api/v1/buyer/sila/ingredient-swap/settings")]
        [ApiAuthorization(Name = "MANAGE_SILA_RECIPE")]
        [SwaggerOperation("UpsertSilaLocationSwapSettings")]
        [SwaggerResponse(200, type: typeof(SilaLocationSwapSettingsDto))]
        public async Task<IActionResult> UpsertSettings([FromBody] SilaLocationSwapSettingsDto request)
        {
            return Ok(await _mediator.Send(new UpsertSilaLocationSwapSettingsCommand
            {
                OrganizationId = GetOrganizationId(),
                Request = request ?? new SilaLocationSwapSettingsDto()
            }));
        }

        [HttpPost]
        [Route("api/v1/buyer/sila/ingredient-swap/proposals/{proposalId}/confirm")]
        [ApiAuthorization(Name = "MANAGE_SILA_RECIPE")]
        [SwaggerOperation("ConfirmSilaProactiveSwap")]
        [SwaggerResponse(200, type: typeof(SilaSwapApplyResultDto))]
        public async Task<IActionResult> ConfirmProposal([FromRoute] Guid proposalId, [FromBody] SilaSwapPreviewRequestDto? request)
        {
            return Ok(await _mediator.Send(new ConfirmSilaProactiveSwapCommand
            {
                OrganizationId = GetOrganizationId(),
                UserId = GetUserId(),
                RoleId = GetRoleId(),
                ProposalId = proposalId,
                SubstituteMaterialId = request?.ReplacementMaterialId == Guid.Empty ? null : request?.ReplacementMaterialId,
                Quantity = request?.ReplacementQuantity,
                Uom = request?.ReplacementUom,
                Scope = string.IsNullOrWhiteSpace(request?.Scope) ? "PERMANENT" : request!.Scope
            }));
        }
    }
}
