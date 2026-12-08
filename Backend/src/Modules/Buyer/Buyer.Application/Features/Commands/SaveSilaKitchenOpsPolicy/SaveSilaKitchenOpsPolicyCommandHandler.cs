using Buyer.Application.Features.Shared;
using Buyer.Domain.Dtos;
using Buyer.Domain.Entities;
using Buyer.Infrastructure.Contracts.IRepository;
using MediatR;
using SharedKernel.LoggerServices;

namespace Buyer.Application.Features.Commands.SaveSilaKitchenOpsPolicy
{
    public class SaveSilaKitchenOpsPolicyCommandHandler : IRequestHandler<SaveSilaKitchenOpsPolicyCommand, SilaKitchenOpsPolicyDto>
    {
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;

        public SaveSilaKitchenOpsPolicyCommandHandler(IRepositoryWrapper repository, ILoggerManager logger)
        {
            _repository = repository;
            _logger = logger;
        }

        public async Task<SilaKitchenOpsPolicyDto> Handle(SaveSilaKitchenOpsPolicyCommand command, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, command.OrganizationId);
            await SilaAccess.EnsureLocationAccessAsync(
                _repository, _logger, buyer.Id, command.UserId, command.RoleId, command.LocationId, cancellationToken);
            InventoryLocation location = await SilaAccess.GetLocationAsync(_repository, _logger, buyer.Id, command.LocationId);

            SilaKitchenShortageMonitor.ApplyPolicyWrite(location, command.Request);
            _repository.InventoryLocation.Update(location);
            await _repository.SaveAsync();

            _logger.LogInfo($"Kitchen ops policy saved. LocationId={location.Id}");
            return SilaKitchenShortageMonitor.ResolvePolicy(location);
        }
    }
}
