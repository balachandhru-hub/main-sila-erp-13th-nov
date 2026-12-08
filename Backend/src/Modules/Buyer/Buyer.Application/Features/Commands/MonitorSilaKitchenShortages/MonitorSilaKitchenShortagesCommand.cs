using MediatR;

namespace Buyer.Application.Features.Commands.MonitorSilaKitchenShortages
{
    /// <summary>Scheduled kitchen shortage monitor for locations with automatic MSE enabled.</summary>
    public class MonitorSilaKitchenShortagesCommand : IRequest<int>
    {
        public Guid? BuyerId { get; set; }
    }
}
