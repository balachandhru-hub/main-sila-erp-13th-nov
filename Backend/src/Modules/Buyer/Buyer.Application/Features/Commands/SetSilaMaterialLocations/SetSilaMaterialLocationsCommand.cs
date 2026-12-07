using Buyer.Domain.Dtos;
using MediatR;

namespace Buyer.Application.Features.Commands.SetSilaMaterialLocations
{
    public class SetSilaMaterialLocationsCommand : IRequest<int>
    {
        public Guid OrganizationId { get; set; }
        public Guid UserId { get; set; }
        public Guid RoleId { get; set; }
        public Guid MaterialId { get; set; }
        public SilaMaterialStockingWriteDto Request { get; set; } = new();
    }
}
