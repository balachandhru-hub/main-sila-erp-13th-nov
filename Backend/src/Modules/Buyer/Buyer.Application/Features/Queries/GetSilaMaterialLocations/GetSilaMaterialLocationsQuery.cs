using Buyer.Domain.Dtos;
using MediatR;

namespace Buyer.Application.Features.Queries.GetSilaMaterialLocations
{
    public class GetSilaMaterialLocationsQuery : IRequest<List<SilaMaterialLocationDto>>
    {
        public Guid OrganizationId { get; set; }
        public Guid MaterialId { get; set; }
    }
}
