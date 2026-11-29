using Buyer.Application.Features.Commands.ReassignSilaApproval;
using Buyer.Application.Features.Queries.GetSilaApprovalApprovers;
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
    /// <summary>Reassign the pending approval level of a price change or recipe to another approver of the same flow type.</summary>
    [ApiController]
    public class SilaApprovalReassignController : BaseController
    {
        private const string APPROVER_PERMISSIONS = "APPROVE_SILA_PRICE,APPROVE_SILA_RECIPE";

        private readonly IMediator _mediator;
        private readonly ILoggerManager _logger;

        public SilaApprovalReassignController(IMediator mediator, ILoggerManager logger)
        {
            _mediator = mediator;
            _logger = logger;
        }

        [HttpGet]
        [Route("api/v1/buyer/sila/approvals/approvers")]
        [ApiAuthorization(AnyOf = APPROVER_PERMISSIONS)]
        [SwaggerOperation("GetSilaApprovalApprovers")]
        [SwaggerResponse(200, type: typeof(List<SilaApprovalApproverDto>))]
        public async Task<IActionResult> Approvers([FromQuery] string referenceType)
        {
            List<SilaApprovalApproverDto> result = await _mediator.Send(new GetSilaApprovalApproversQuery
            {
                OrganizationId = GetOrganizationId(),
                ReferenceType = (referenceType ?? string.Empty).Trim().ToUpperInvariant()
            });
            return Ok(result);
        }

        [HttpPost]
        [Route("api/v1/buyer/sila/approvals/reassign")]
        [ApiAuthorization(AnyOf = APPROVER_PERMISSIONS)]
        [SwaggerOperation("ReassignSilaApproval")]
        [SwaggerResponse(200, type: typeof(SuccessResponseDto))]
        public async Task<IActionResult> Reassign([FromBody] SilaApprovalReassignWriteDto request)
        {
            _logger.LogDebug($"Reassigning approval. ReferenceType: {request?.ReferenceType}, ReferenceId: {request?.ReferenceId}");
            Guid id = await _mediator.Send(new ReassignSilaApprovalCommand
            {
                OrganizationId = GetOrganizationId(),
                UserId = GetUserId(),
                RoleId = GetRoleId(),
                ReferenceType = (request?.ReferenceType ?? string.Empty).Trim().ToUpperInvariant(),
                ReferenceId = request?.ReferenceId ?? Guid.Empty,
                NewApproverId = request?.NewApproverId ?? Guid.Empty
            });
            return Ok(new SuccessResponseDto { Id = id.ToString(), StatusCode = 200, Message = "Success", Description = "Approval reassigned." });
        }
    }
}
