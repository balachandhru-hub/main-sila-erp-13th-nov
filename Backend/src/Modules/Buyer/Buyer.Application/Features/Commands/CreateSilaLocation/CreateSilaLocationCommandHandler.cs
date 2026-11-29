using Buyer.Application.Contracts;
using Buyer.Application.Features.Shared;
using Buyer.Domain.Entities;
using Buyer.Infrastructure.Contracts.IRepository;
using MediatR;
using SharedKernel.LoggerServices;

namespace Buyer.Application.Features.Commands.CreateSilaLocation
{
    public class CreateSilaLocationCommandHandler : IRequestHandler<CreateSilaLocationCommand, Guid>
    {
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;
        private readonly IIdentityApiClient _identityApiClient;

        public CreateSilaLocationCommandHandler(IRepositoryWrapper repository, ILoggerManager logger, IIdentityApiClient identityApiClient)
        {
            _repository = repository;
            _logger = logger;
            _identityApiClient = identityApiClient;
        }

        public async Task<Guid> Handle(CreateSilaLocationCommand request, CancellationToken cancellationToken)
        {
            _logger.LogInfo($"Creating inventory location. OrganizationId: {request.OrganizationId}, LocationCode: {request.Request.LocationCode}");

            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            await SilaLocationRules.ValidateAsync(_repository, _logger, buyer.Id, request.Request, null, cancellationToken);
            await SilaLocationOrganizationChecks.RunAsync(
                _repository, _logger, _identityApiClient, request.OrganizationId, buyer.Id, request.Request, null, cancellationToken);

            InventoryLocation location = new InventoryLocation
            {
                Id = Guid.NewGuid(),
                BuyerId = buyer.Id,
                IsActive = true
            };
            SilaLocationRules.Apply(location, request.Request);
            SilaLocationOrganizationChecks.InheritTimeZone(
                location, await _repository.BuyerProperty.FindFirstByConditionAsync(x => x.Id == location.PropertyId && x.BuyerId == buyer.Id));
            _repository.InventoryLocation.Create(location);
            await _repository.SaveAsync();

            _logger.LogInfo($"Inventory location created. LocationId: {location.Id}, BuyerId: {buyer.Id}");
            return location.Id;
        }
    }
}
