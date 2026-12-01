using Buyer.Application.Features.Commands.SilaInventoryEvidence;
using Buyer.Domain.Dtos;
using MediatR;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using SharedKernel.Attributes;
using SharedKernel.Controllers;
using SharedKernel.LoggerServices;
using Swashbuckle.AspNetCore.Annotations;

namespace Buyer.API.Controllers
{
    /// <summary>Proof photos of waste, damage, count variances, transfers and goods issues.</summary>
    [ApiController]
    public class SilaInventoryEvidenceController : BaseController
    {
        private const long UPLOAD_LIMIT = 9L * 1024 * 1024;

        private readonly IMediator _mediator;
        private readonly ILoggerManager _logger;

        public SilaInventoryEvidenceController(IMediator mediator, ILoggerManager logger)
        {
            _mediator = mediator;
            _logger = logger;
        }

        [HttpPost]
        [Route("api/v1/buyer/sila/inventory/evidence")]
        [ApiAuthorization(Name = "VIEW_SILA_INVENTORY")]
        [Consumes("multipart/form-data")]
        [RequestSizeLimit(UPLOAD_LIMIT)]
        [SwaggerOperation("AddSilaInventoryEvidence")]
        [SwaggerResponse(200, type: typeof(SilaInventoryEvidenceDto))]
        public async Task<IActionResult> Add([FromForm] string referenceType, [FromForm] Guid referenceId, [FromForm] string? note, IFormFile file)
        {
            _logger.LogDebug($"Adding evidence photo. ReferenceType: {referenceType}, ReferenceId: {referenceId}, Bytes: {file?.Length}");
            byte[] content = Array.Empty<byte>();
            if (file != null && file.Length > 0)
            {
                using MemoryStream stream = new MemoryStream();
                await file.CopyToAsync(stream);
                content = stream.ToArray();
            }

            SilaInventoryEvidenceDto result = await _mediator.Send(new AddSilaInventoryEvidenceCommand
            {
                OrganizationId = GetOrganizationId(),
                UserId = GetUserId(),
                Request = new SilaInventoryEvidenceUploadDto
                {
                    ReferenceType = referenceType,
                    ReferenceId = referenceId,
                    Note = note,
                    FileName = file?.FileName ?? string.Empty,
                    Content = content
                }
            });
            return Ok(result);
        }

        [HttpGet]
        [Route("api/v1/buyer/sila/inventory/evidence")]
        [ApiAuthorization(Name = "VIEW_SILA_INVENTORY")]
        [SwaggerOperation("GetSilaInventoryEvidence")]
        [SwaggerResponse(200, type: typeof(List<SilaInventoryEvidenceDto>))]
        public async Task<IActionResult> List([FromQuery] string referenceType, [FromQuery] Guid referenceId)
        {
            List<SilaInventoryEvidenceDto> result = await _mediator.Send(new GetSilaInventoryEvidenceQuery
            {
                OrganizationId = GetOrganizationId(),
                ReferenceType = referenceType,
                ReferenceId = referenceId
            });
            return Ok(result);
        }

        [HttpGet]
        [Route("api/v1/buyer/sila/inventory/evidence/{evidenceId:guid}/file")]
        [ApiAuthorization(Name = "VIEW_SILA_INVENTORY")]
        [SwaggerOperation("GetSilaInventoryEvidenceFile")]
        [SwaggerResponse(200, type: typeof(FileContentResult))]
        public async Task<IActionResult> GetFile([FromRoute] Guid evidenceId)
        {
            SilaStockCountPhotoFileDto result = await _mediator.Send(new GetSilaInventoryEvidenceFileQuery
            {
                OrganizationId = GetOrganizationId(),
                EvidenceId = evidenceId
            });
            return File(result.Content, result.ContentType, result.FileName);
        }
    }
}
