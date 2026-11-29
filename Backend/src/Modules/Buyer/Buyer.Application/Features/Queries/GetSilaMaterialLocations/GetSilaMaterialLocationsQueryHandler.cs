using Buyer.Application.Features.Shared;
using Buyer.Domain.Dtos;
using Buyer.Domain.Entities;
using MaterialEntity = Buyer.Domain.Entities.ItemBuyerMaster;
using Buyer.Infrastructure.Contracts.IRepository;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SharedKernel.LoggerServices;

namespace Buyer.Application.Features.Queries.GetSilaMaterialLocations
{
    /// <summary>Every plant / storage location that can stock the material, flagged with the ones it is stocked at.</summary>
    public class GetSilaMaterialLocationsQueryHandler : IRequestHandler<GetSilaMaterialLocationsQuery, List<SilaMaterialLocationDto>>
    {
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;

        public GetSilaMaterialLocationsQueryHandler(IRepositoryWrapper repository, ILoggerManager logger)
        {
            _repository = repository;
            _logger = logger;
        }

        public async Task<List<SilaMaterialLocationDto>> Handle(GetSilaMaterialLocationsQuery request, CancellationToken cancellationToken)
        {
            _logger.LogInfo($"Fetching material storage locations. MaterialId: {request.MaterialId}, OrganizationId: {request.OrganizationId}");

            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            MaterialEntity material = await SilaLocationRules.GetMaterialAsync(_repository, _logger, buyer.Id, request.MaterialId);
            List<SilaMaterialLocationDto> locations = await SilaMaterialStocking.GetEligibleLocationsAsync(_repository, buyer.Id, cancellationToken);
            Dictionary<Guid, HashSet<Guid>> assigned = await SilaMaterialStocking.GetAssignedAsync(_repository, new[] { material.Id }, cancellationToken);
            HashSet<Guid> current = assigned.TryGetValue(material.Id, out HashSet<Guid>? set) ? set : new HashSet<Guid>();
            Dictionary<Guid, decimal> onHand = (await _repository.InventoryBalance
                    .FindByCondition(x => x.MaterialId == material.Id)
                    .Select(x => new { x.LocationId, x.OnHandQty })
                    .ToListAsync(cancellationToken))
                .GroupBy(x => x.LocationId)
                .ToDictionary(x => x.Key, x => x.Sum(row => row.OnHandQty));
            foreach (SilaMaterialLocationDto location in locations)
            {
                location.Assigned = current.Contains(location.LocationId);
                location.OnHandQty = onHand.TryGetValue(location.LocationId, out decimal qty) ? qty : 0;
            }

            _logger.LogInfo($"Material storage locations fetched. Count: {locations.Count}, Assigned: {current.Count}");
            return locations;
        }
    }
}
