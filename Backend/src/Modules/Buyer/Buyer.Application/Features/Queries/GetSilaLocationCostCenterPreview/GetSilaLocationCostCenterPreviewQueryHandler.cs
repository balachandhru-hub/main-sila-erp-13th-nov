using Buyer.Application.Features.Shared;
using Buyer.Domain.Dtos;
using Buyer.Domain.Entities;
using Buyer.Infrastructure.Contracts.IRepository;
using MediatR;
using SharedKernel.LoggerServices;

namespace Buyer.Application.Features.Queries.GetSilaLocationCostCenterPreview
{
    public class GetSilaLocationCostCenterPreviewQueryHandler : IRequestHandler<GetSilaLocationCostCenterPreviewQuery, SilaLocationCostCenterPreviewDto>
    {
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;

        public GetSilaLocationCostCenterPreviewQueryHandler(IRepositoryWrapper repository, ILoggerManager logger)
        {
            _repository = repository;
            _logger = logger;
        }

        public async Task<SilaLocationCostCenterPreviewDto> Handle(GetSilaLocationCostCenterPreviewQuery request, CancellationToken cancellationToken)
        {
            _logger.LogInfo($"Previewing the Goods Issue cost center. LocationId: {request.LocationId}");

            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            InventoryLocation location = await SilaAccess.GetLocationAsync(_repository, _logger, buyer.Id, request.LocationId);
            BuyerProperty? property = await _repository.BuyerProperty
                .FindFirstByConditionAsync(x => x.Id == location.PropertyId && x.BuyerId == buyer.Id);

            // The same determination Goods Issue posting uses.
            SilaGoodsIssueCostCenterResolution resolution = await SilaGoodsIssueCostCenterRules.ResolveDetailedAsync(
                _repository, buyer.Id, location.PropertyId, property?.PlantCode, location.StorageLocationCode, location.CostCenter, cancellationToken);

            return new SilaLocationCostCenterPreviewDto
            {
                LocationId = location.Id,
                CostCenter = resolution.CostCenter,
                Source = resolution.Source,
                MappingId = resolution.MappingId
            };
        }
    }
}
