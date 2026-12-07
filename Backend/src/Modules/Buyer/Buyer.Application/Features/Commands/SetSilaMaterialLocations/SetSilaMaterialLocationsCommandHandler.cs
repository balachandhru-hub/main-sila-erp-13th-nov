using Buyer.Application.Features.Shared;
using Buyer.Domain.Dtos;
using Buyer.Domain.Entities;
using Buyer.Infrastructure.Contracts.IRepository;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SharedKernel.ExceptionHandler;
using SharedKernel.LoggerServices;

namespace Buyer.Application.Features.Commands.SetSilaMaterialLocations
{
    /// <summary>
    /// Saves the full set of plants / storage locations a material is stocked at. Locations in the list are added (or
    /// reactivated); the ones left out are deactivated unless the material still has stock there. Returns the number of
    /// stocking rows added, reactivated or deactivated.
    /// </summary>
    public class SetSilaMaterialLocationsCommandHandler : IRequestHandler<SetSilaMaterialLocationsCommand, int>
    {
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;

        public SetSilaMaterialLocationsCommandHandler(IRepositoryWrapper repository, ILoggerManager logger)
        {
            _repository = repository;
            _logger = logger;
        }

        public Task<int> Handle(SetSilaMaterialLocationsCommand request, CancellationToken cancellationToken)
        {
            return SilaRetry.RunAsync(_repository, _logger, nameof(SetSilaMaterialLocationsCommand), () => HandleOnceAsync(request, cancellationToken));
        }

        private async Task<int> HandleOnceAsync(SetSilaMaterialLocationsCommand request, CancellationToken cancellationToken)
        {
            _logger.LogInfo($"Saving material storage locations. MaterialId: {request.MaterialId}, OrganizationId: {request.OrganizationId}");

            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            ItemBuyerMaster material = await SilaLocationRules.GetMaterialAsync(_repository, _logger, buyer.Id, request.MaterialId);
            HashSet<Guid> wanted = (request.Request.LocationIds ?? new List<Guid>()).ToHashSet();

            List<SilaMaterialLocationDto> eligible = await SilaMaterialStocking.GetEligibleLocationsAsync(_repository, buyer.Id, cancellationToken);
            HashSet<Guid> eligibleIds = eligible.Select(x => x.LocationId).ToHashSet();
            if (wanted.Any(x => !eligibleIds.Contains(x)))
            {
                _logger.LogError($"Storage location not eligible. MaterialId: {material.Id}");
                throw new BadRequestCustomException("Storage location not found.", "Select active store or outlet locations of this organization.");
            }

            if (wanted.Count > 0 && !material.IsInventoryItem)
            {
                _logger.LogError($"Material is not an inventory item. MaterialId: {material.Id}");
                throw new BadRequestCustomException("Not an inventory item.", "Turn on Inventory item (Stock) for the material before assigning plants and storage locations.");
            }

            List<InventoryLocationMaterial> rows = await _repository.InventoryLocationMaterial
                .FindByCondition(x => x.MaterialId == material.Id)
                .ToListAsync(cancellationToken);
            Dictionary<Guid, decimal> onHand = (await _repository.InventoryBalance
                    .FindByCondition(x => x.MaterialId == material.Id)
                    .Select(x => new { x.LocationId, x.OnHandQty, x.InTransitQty })
                    .ToListAsync(cancellationToken))
                .GroupBy(x => x.LocationId)
                .ToDictionary(x => x.Key, x => x.Sum(row => Math.Abs(row.OnHandQty) + Math.Abs(row.InTransitQty)));

            List<InventoryLocationMaterial> removals = rows.Where(x => x.IsActive && !wanted.Contains(x.LocationId)).ToList();
            List<string> blocked = removals
                .Where(x => onHand.TryGetValue(x.LocationId, out decimal qty) && qty != 0)
                .Select(x => eligible.FirstOrDefault(location => location.LocationId == x.LocationId)?.LocationCode ?? x.LocationId.ToString())
                .ToList();
            if (blocked.Count > 0)
            {
                _logger.LogError($"Storage location with stock cannot be removed. MaterialId: {material.Id}, Locations: {blocked.Count}");
                throw new BadRequestCustomException(
                    "Stock exists at a location.",
                    $"Move or adjust the stock of {material.MaterialCode} at {string.Join(", ", blocked.Take(10))} before removing it from the location.");
            }

            int changed = 0;
            foreach (InventoryLocationMaterial row in removals)
            {
                row.IsActive = false;
                _repository.InventoryLocationMaterial.Update(row);
                changed++;
            }

            foreach (Guid locationId in wanted)
            {
                changed += await SilaLocationStocking.EnsureStockedAsync(_repository, locationId, new[] { material.Id }, cancellationToken);
            }

            await _repository.SaveAsync();
            _logger.LogInfo($"Material storage locations saved. MaterialId: {material.Id}, Locations: {wanted.Count}, Changed: {changed}");
            return changed;
        }
    }
}
