using Buyer.Domain.Dtos;
using MediatR;

namespace Buyer.Application.Features.Queries.GetSilaKitchenOpsPolicy
{
    public class GetSilaKitchenOpsPolicyQuery : IRequest<SilaKitchenOpsPolicyDto>
    {
        public Guid OrganizationId { get; set; }
        public Guid UserId { get; set; }
        public Guid RoleId { get; set; }
        public Guid LocationId { get; set; }
    }
}
