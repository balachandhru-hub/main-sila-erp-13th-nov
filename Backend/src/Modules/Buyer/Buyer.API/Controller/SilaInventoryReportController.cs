using Buyer.Application.Features.Queries.ExportSilaTransfers;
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
    /// <summary>Excel downloads of SILA ME inventory reports and the material group names used to filter the Material Master.</summary>
    [ApiController]
    public class SilaInventoryReportController : BaseController
    {
        private readonly IMediator _mediator;
        private readonly ILoggerManager _logger;

        public SilaInventoryReportController(IMediator mediator, ILoggerManager logger)
        {
            _mediator = mediator;
            _logger = logger;
        }

        [HttpGet]
        [Route("api/v1/buyer/sila/transfers/export")]
        [ApiAuthorization(Name = "VIEW_SILA_INVENTORY")]
        [SwaggerOperation("ExportSilaTransfers")]
        [SwaggerResponse(200, type: typeof(FileContentResult))]
        public async Task<IActionResult> ExportTransfers(
            [FromQuery] DateTime? fromDate, [FromQuery] DateTime? toDate, [FromQuery] string? status, [FromQuery] string? mode,
            [FromQuery] Guid? fromLocationId, [FromQuery] Guid? toLocationId)
        {
            _logger.LogDebug($"Exporting transfers. From: {fromDate}, To: {toDate}, Status: {status}");
            byte[] file = await _mediator.Send(new ExportSilaTransfersQuery
            {
                OrganizationId = GetOrganizationId(),
                UserId = GetUserId(),
                RoleId = GetRoleId(),
                FromDate = fromDate,
                ToDate = toDate,
                Status = status,
                Mode = mode,
                FromLocationId = fromLocationId,
                ToLocationId = toLocationId
            });
            return File(file, SilaReportWorkbook.CONTENT_TYPE, $"internal-transfers-{DateTime.UtcNow:yyyyMMdd-HHmm}.xlsx");
        }

        [HttpPost]
        [Route("api/v1/buyer/sila/reports/xlsx")]
        [ApiAuthorization(Name = "VIEW_SILA_INVENTORY")]
        [SwaggerOperation("BuildSilaReportExcel")]
        [SwaggerResponse(200, type: typeof(FileContentResult))]
        public async Task<IActionResult> BuildExcel([FromBody] SilaTableExcelDto request)
        {
            byte[] file = await _mediator.Send(new SilaTableExcelCommand { Request = request });
            return File(file, SilaReportWorkbook.CONTENT_TYPE, $"report-{DateTime.UtcNow:yyyyMMdd-HHmm}.xlsx");
        }

        [HttpPut]
        [Route("api/v1/buyer/sila/materials/group-descriptions")]
        [ApiAuthorization(Name = "MANAGE_SILA_MASTER_DATA")]
        [SwaggerOperation("UpdateSilaMaterialGroupDescriptions")]
        [SwaggerResponse(200, type: typeof(SuccessResponseDto))]
        public async Task<IActionResult> UpdateGroupDescriptions([FromBody] SilaMaterialGroupDescriptionsDto request)
        {
            int updated = await _mediator.Send(new UpdateSilaMaterialGroupDescriptionsCommand
            {
                OrganizationId = GetOrganizationId(),
                UserId = GetUserId(),
                Items = request.Items
            });
            return Ok(Success(Guid.Empty, $"Material group names saved on {updated:N0} materials."));
        }

        private static SuccessResponseDto Success(Guid id, string description)
        {
            return new SuccessResponseDto { Id = id.ToString(), StatusCode = 200, Message = "Success", Description = description };
        }
    }
}
