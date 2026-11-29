using Buyer.Domain.Dtos;
using MediatR;

namespace Buyer.Application.Features.Queries.GetSilaLocationConfigurations
{
    /// <summary>Capabilities and readiness of the buyer's locations (Location Master 2.0).</summary>
    public class GetSilaLocationConfigurationsQuery : IRequest<List<SilaLocationConfigurationDto>>
    {
        public Guid OrganizationId { get; set; }

        /// <summary>ACTIVE (default) | INACTIVE | ALL.</summary>
        public string? Status { get; set; }
    }
}
