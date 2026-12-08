using Buyer.Domain.Dtos;
using MediatR;

namespace Buyer.Application.Features.Commands.EvaluateSilaKitchenShortage
{
    public class EvaluateSilaKitchenShortageCommand : IRequest<SilaKitchenShortageEvaluateResultDto>
    {
        public Guid OrganizationId { get; set; }
        public Guid UserId { get; set; }
        public Guid RoleId { get; set; }
        public SilaKitchenShortageEvaluateRequestDto Request { get; set; } = new SilaKitchenShortageEvaluateRequestDto();
    }
}
