using Buyer.Application.Features.Commands.SilaUserPreference;
using MediatR;
using Microsoft.AspNetCore.Mvc;
using SharedKernel.Attributes;
using SharedKernel.Controllers;
using SharedKernel.LoggerServices;
using Swashbuckle.AspNetCore.Annotations;
using System.Text.Json;

namespace Buyer.API.Controllers
{
    /// <summary>Personal screen preferences (Flexi Filter layout, saved views) per user and tenant.</summary>
    [ApiController]
    public class SilaUserPreferenceController : BaseController
    {
        private readonly IMediator _mediator;
        private readonly ILoggerManager _logger;

        public SilaUserPreferenceController(IMediator mediator, ILoggerManager logger)
        {
            _mediator = mediator;
            _logger = logger;
        }

        [HttpGet]
        [Route("api/v1/buyer/sila/preferences/{scope}")]
        [ApiAuthorization(Name = "VIEW_SILA_INVENTORY")]
        [SwaggerOperation("GetSilaUserPreference")]
        public async Task<IActionResult> Get(string scope)
        {
            string payload = await _mediator.Send(new GetSilaUserPreferenceQuery
            {
                OrganizationId = GetOrganizationId(),
                UserId = GetUserId(),
                Scope = scope
            });
            return Content(payload, "application/json");
        }

        [HttpPut]
        [Route("api/v1/buyer/sila/preferences/{scope}")]
        [ApiAuthorization(Name = "VIEW_SILA_INVENTORY")]
        [SwaggerOperation("SaveSilaUserPreference")]
        public async Task<IActionResult> Save(string scope, [FromBody] JsonElement body)
        {
            string payload = await _mediator.Send(new SaveSilaUserPreferenceCommand
            {
                OrganizationId = GetOrganizationId(),
                UserId = GetUserId(),
                Scope = scope,
                Payload = body.GetRawText()
            });
            return Content(payload, "application/json");
        }
    }
}
