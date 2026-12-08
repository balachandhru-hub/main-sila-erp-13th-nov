using Buyer.Domain.Dtos;
using MediatR;

namespace Buyer.Application.Features.Commands.SaveSilaKitchenOpsPolicy
{
    public class SaveSilaKitchenOpsPolicyCommand : IRequest<SilaKitchenOpsPolicyDto>
    {
        public Guid OrganizationId { get; set; }
        public Guid UserId { get; set; }
        public Guid RoleId { get; set; }
        public Guid LocationId { get; set; }
        public SilaKitchenOpsPolicyWriteDto Request { get; set; } = new SilaKitchenOpsPolicyWriteDto();
    }
}
