using Buyer.Application.Features.Shared;
using Buyer.Domain.Dtos;
using Buyer.Domain.Entities;
using Buyer.Infrastructure.Contracts.IRepository;
using MediatR;
using SharedKernel.LoggerServices;

namespace Buyer.Application.Features.Queries.GetSilaKitchenOpsPolicy
{
    public class GetSilaKitchenOpsPolicyQueryHandler : IRequestHandler<GetSilaKitchenOpsPolicyQuery, SilaKitchenOpsPolicyDto>
    {
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;

        public GetSilaKitchenOpsPolicyQueryHandler(IRepositoryWrapper repository, ILoggerManager logger)
        {
            _repository = repository;
            _logger = logger;
        }

        public async Task<SilaKitchenOpsPolicyDto> Handle(GetSilaKitchenOpsPolicyQuery request, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            await SilaAccess.EnsureLocationAccessAsync(
                _repository, _logger, buyer.Id, request.UserId, request.RoleId, request.LocationId, cancellationToken);
            InventoryLocation location = await SilaAccess.GetLocationAsync(_repository, _logger, buyer.Id, request.LocationId);
            return SilaKitchenShortageMonitor.ResolvePolicy(location);
        }
    }
}
