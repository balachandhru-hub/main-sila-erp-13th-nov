using Microsoft.EntityFrameworkCore;
using Buyer.Domain.Dtos;
using Buyer.Domain.Entities;
using Buyer.Infrastructure.Contracts.IRepository;

namespace Buyer.Application.Features.Shared
{
    /// <summary>
    /// Plant and storage location maintenance of a material: which locations stock it (InventoryLocationMaterial rows),
    /// read for the Material Master, the Excel export and the semicolon separated Plant / StorageLocation columns of the import.
    /// </summary>
    public static class SilaMaterialStocking
    {
        public const char LIST_SEPARATOR = ';';

        /// <summary>The active locations that can hold stock (venues cannot), with the plant of their property.</summary>
        public static async Task<List<SilaMaterialLocationDto>> GetEligibleLocationsAsync(
            IRepositoryWrapper repository, Guid buyerId, CancellationToken cancellationToken)
        {
            Dictionary<Guid, BuyerProperty> properties = await repository.BuyerProperty
                .FindByCondition(x => x.BuyerId == buyerId && x.IsActive)
                .ToDictionaryAsync(x => x.Id, cancellationToken);
            List<InventoryLocation> locations = await repository.InventoryLocation
                .FindByCondition(x => x.BuyerId == buyerId && x.IsActive && x.LocationType != Buyer.Domain.Common.Common.SILA_LOCATION_VENUE && x.InventoryEnabled != false)
                .ToListAsync(cancellationToken);
            return locations
                .Select(x => new SilaMaterialLocationDto
                {
                    LocationId = x.Id,
                    LocationCode = string.IsNullOrWhiteSpace(x.StorageLocationCode) ? x.LocationCode : x.StorageLocationCode.Trim(),
                    LocationName = x.LocationName,
                    LocationType = x.LocationType,
                    PropertyId = x.PropertyId,
                    PlantCode = properties.TryGetValue(x.PropertyId, out BuyerProperty? property) ? property.PlantCode : string.Empty,
                    PropertyName = properties.TryGetValue(x.PropertyId, out BuyerProperty? named) ? named.PropertyName : null
                })
                .OrderBy(x => x.PlantCode)
                .ThenBy(x => x.LocationCode)
                .ToList();
        }

        /// <summary>Active stocking rows of the materials as (material, location) pairs.</summary>
        public static async Task<Dictionary<Guid, HashSet<Guid>>> GetAssignedAsync(
            IRepositoryWrapper repository, IEnumerable<Guid> materialIds, CancellationToken cancellationToken)
        {
            List<Guid> ids = materialIds.Distinct().ToList();
            if (ids.Count == 0)
            {
                return new Dictionary<Guid, HashSet<Guid>>();
            }

            List<(Guid MaterialId, Guid LocationId)> rows = (await repository.InventoryLocationMaterial
                    .FindByCondition(x => x.IsActive && ids.Contains(x.MaterialId))
                    .Select(x => new { x.MaterialId, x.LocationId })
                    .ToListAsync(cancellationToken))
                .Select(x => (x.MaterialId, x.LocationId))
                .ToList();
            return rows.GroupBy(x => x.MaterialId).ToDictionary(x => x.Key, x => x.Select(row => row.LocationId).ToHashSet());
        }

        /// <summary>The active storage locations of each material (Assigned = true), with the plant of each.</summary>
        public static async Task<Dictionary<Guid, List<SilaMaterialLocationDto>>> GetStockingAsync(
            IRepositoryWrapper repository, Guid buyerId, IEnumerable<Guid> materialIds, CancellationToken cancellationToken)
        {
            List<Guid> ids = materialIds.Distinct().ToList();
            Dictionary<Guid, List<SilaMaterialLocationDto>> result = new Dictionary<Guid, List<SilaMaterialLocationDto>>();
            if (ids.Count == 0)
            {
                return result;
            }

            Dictionary<Guid, SilaMaterialLocationDto> locations = (await GetEligibleLocationsAsync(repository, buyerId, cancellationToken))
                .ToDictionary(x => x.LocationId);
            Dictionary<Guid, HashSet<Guid>> assigned = await GetAssignedAsync(repository, ids, cancellationToken);
            foreach (KeyValuePair<Guid, HashSet<Guid>> pair in assigned)
            {
                List<SilaMaterialLocationDto> list = pair.Value
                    .Where(locations.ContainsKey)
                    .Select(x => locations[x])
                    .Select(x => new SilaMaterialLocationDto
                    {
                        LocationId = x.LocationId, LocationCode = x.LocationCode, LocationName = x.LocationName, LocationType = x.LocationType,
                        PropertyId = x.PropertyId, PlantCode = x.PlantCode, PropertyName = x.PropertyName, Assigned = true
                    })
                    .OrderBy(x => x.PlantCode, StringComparer.Ordinal)
                    .ThenBy(x => x.LocationCode, StringComparer.Ordinal)
                    .ToList();
                if (list.Count > 0)
                {
                    result[pair.Key] = list;
                }
            }

            return result;
        }

        /// <summary>"1050;1060" to ["1050", "1060"]: trimmed, upper case, distinct, empty parts dropped.</summary>
        public static List<string> SplitList(string? value)
        {
            if (string.IsNullOrWhiteSpace(value))
            {
                return new List<string>();
            }

            return value.Split(new[] { LIST_SEPARATOR, ',', '\n' }, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .Select(x => x.ToUpperInvariant())
                .Where(x => x.Length > 0)
                .Distinct()
                .ToList();
        }

        public static string JoinList(IEnumerable<string> values)
        {
            return string.Join(LIST_SEPARATOR, values.Where(x => !string.IsNullOrWhiteSpace(x)).Distinct().OrderBy(x => x, StringComparer.Ordinal));
        }

        /// <summary>
        /// Resolves the Plant and StorageLocation cells of one Excel row to locations. With both, a storage location must
        /// belong to one of the plants; with a plant only, every storage location of the plant; with storage locations
        /// only, the code must be unique across plants. Problems are added to errors.
        /// </summary>
        public static List<SilaMaterialLocationDto> Resolve(
            List<string> plants, List<string> storageLocations, List<SilaMaterialLocationDto> eligible, List<string> errors)
        {
            List<SilaMaterialLocationDto> result = new List<SilaMaterialLocationDto>();
            HashSet<string> knownPlants = eligible.Select(x => x.PlantCode.ToUpperInvariant()).ToHashSet();
            foreach (string plant in plants.Where(x => !knownPlants.Contains(x)))
            {
                errors.Add($"Plant {plant} does not exist or has no storage locations.");
            }

            List<string> validPlants = plants.Where(knownPlants.Contains).ToList();
            if (storageLocations.Count == 0)
            {
                result.AddRange(eligible.Where(x => validPlants.Contains(x.PlantCode.ToUpperInvariant())));
                return result;
            }

            foreach (string code in storageLocations)
            {
                List<SilaMaterialLocationDto> matches = eligible
                    .Where(x => string.Equals(x.LocationCode, code, StringComparison.OrdinalIgnoreCase))
                    .ToList();
                if (matches.Count == 0)
                {
                    errors.Add($"Storage location {code} does not exist.");
                    continue;
                }

                if (plants.Count > 0)
                {
                    matches = matches.Where(x => plants.Contains(x.PlantCode.ToUpperInvariant())).ToList();
                    if (matches.Count == 0)
                    {
                        errors.Add($"Storage location {code} is not in plant {string.Join(LIST_SEPARATOR, plants)}.");
                        continue;
                    }
                }
                else if (matches.Count > 1)
                {
                    errors.Add($"Storage location {code} exists in plants {string.Join(LIST_SEPARATOR, matches.Select(x => x.PlantCode))}; add the Plant column.");
                    continue;
                }

                result.AddRange(matches);
            }

            return result.GroupBy(x => x.LocationId).Select(x => x.First()).ToList();
        }
    }
}
