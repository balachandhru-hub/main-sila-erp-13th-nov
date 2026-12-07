using Buyer.Application.Features.Shared;
using Buyer.Domain.Dtos;
using Buyer.Domain.Entities;
using Buyer.Infrastructure.Contracts.IRepository;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SharedKernel.LoggerServices;

namespace Buyer.Application.Features.Queries.GetSilaLocationConfigurations
{
    public class GetSilaLocationConfigurationsQueryHandler : IRequestHandler<GetSilaLocationConfigurationsQuery, List<SilaLocationConfigurationDto>>
    {
        private static readonly string[] StatusFilters =
        {
            SilaLocationRules.STATUS_ACTIVE, SilaLocationRules.STATUS_INACTIVE, SilaLocationRules.STATUS_ALL
        };

        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;

        public GetSilaLocationConfigurationsQueryHandler(IRepositoryWrapper repository, ILoggerManager logger)
        {
            _repository = repository;
            _logger = logger;
        }

        public async Task<List<SilaLocationConfigurationDto>> Handle(GetSilaLocationConfigurationsQuery request, CancellationToken cancellationToken)
        {
            _logger.LogInfo($"Fetching location configuration. OrganizationId: {request.OrganizationId}");

            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            string status = string.IsNullOrWhiteSpace(request.Status)
                ? SilaLocationRules.STATUS_ACTIVE
                : SilaInputRules.OneOf(_logger, request.Status, StatusFilters, "status");
            IQueryable<InventoryLocation> query = _repository.InventoryLocation.FindByCondition(x => x.BuyerId == buyer.Id);
            if (status != SilaLocationRules.STATUS_ALL)
            {
                bool active = status == SilaLocationRules.STATUS_ACTIVE;
                query = query.Where(x => x.IsActive == active);
            }

            List<InventoryLocation> locations = await query.ToListAsync(cancellationToken);
            List<SilaLocationConfigurationDto> result = await SilaLocationReadiness.EvaluateAsync(_repository, buyer.Id, locations, cancellationToken);

            _logger.LogInfo($"Location configuration fetched. Count: {result.Count}, BuyerId: {buyer.Id}");
            return result;
        }
    }
}
