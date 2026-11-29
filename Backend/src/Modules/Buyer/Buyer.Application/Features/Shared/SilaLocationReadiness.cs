using Buyer.Domain.Common;
using Buyer.Domain.Dtos;
using Buyer.Domain.Entities;
using Buyer.Infrastructure.Contracts.IRepository;
using Microsoft.EntityFrameworkCore;

namespace Buyer.Application.Features.Shared
{
    /// <summary>
    /// Location Master 2.0 configuration readiness. Every check is a defined rule over saved configuration (capabilities,
    /// organization mapping, stock levels, Goods Issue cost center, user access); nothing here is scored by estimation.
    /// A failed ERROR check blocks the operation it names; a failed WARNING check is incomplete but not blocking.
    /// </summary>
    public static class SilaLocationReadiness
    {
        public const string READY = "READY";
        public const string ATTENTION = "ATTENTION";
        public const string NOT_READY = "NOT_READY";
        public const string ERROR = "ERROR";
        public const string WARNING = "WARNING";

        /// <summary>What the checks of one location are evaluated against.</summary>
        public class Inputs
        {
            public InventoryLocation Location { get; set; } = null!;
            public List<SilaLocationCapabilityDto> Capabilities { get; set; } = new();
            public BuyerProperty? Property { get; set; }
            public InventoryLocation? Parent { get; set; }
            public int StockLevelCount { get; set; }
            public int UserCount { get; set; }
            public SilaGoodsIssueCostCenterResolution CostCenter { get; set; } =
                new(null, SilaGoodsIssueCostCenterResolution.NONE, null);
            public DateTime UtcNow { get; set; }
        }

        /// <summary>The configuration (capabilities and readiness) of the given locations, with the batched lookups it needs.</summary>
        public static async Task<List<SilaLocationConfigurationDto>> EvaluateAsync(
            IRepositoryWrapper repository, Guid buyerId, List<InventoryLocation> targets, CancellationToken cancellationToken)
        {
            Dictionary<Guid, InventoryLocation> all = (await repository.InventoryLocation
                    .FindByCondition(x => x.BuyerId == buyerId)
                    .ToListAsync(cancellationToken))
                .ToDictionary(x => x.Id);
            Dictionary<Guid, BuyerProperty> properties = await repository.BuyerProperty
                .FindByCondition(x => x.BuyerId == buyerId)
                .ToDictionaryAsync(x => x.Id, cancellationToken);
            List<Guid> targetIds = targets.Select(x => x.Id).ToList();
            Dictionary<Guid, int> stockLevels = (await repository.InventoryLocationMaterial
                    .FindByCondition(x => targetIds.Contains(x.LocationId) && x.IsActive)
                    .Select(x => x.LocationId)
                    .ToListAsync(cancellationToken))
                .GroupBy(x => x)
                .ToDictionary(x => x.Key, x => x.Count());
            Dictionary<Guid, int> users = (await repository.InventoryLocationUserMapping
                    .FindByCondition(x => targetIds.Contains(x.LocationId) && x.IsActive)
                    .Select(x => x.LocationId)
                    .ToListAsync(cancellationToken))
                .GroupBy(x => x)
                .ToDictionary(x => x.Key, x => x.Count());
            Dictionary<Guid, int> children = all.Values
                .Where(x => x.IsActive && x.ParentLocationId != null)
                .GroupBy(x => x.ParentLocationId!.Value)
                .ToDictionary(x => x.Key, x => x.Count());

            List<GoodsIssueCostCenter> costCenterRows = await repository.GoodsIssueCostCenter
                .FindByCondition(x => x.BuyerId == buyerId && x.IsActive)
                .ToListAsync(cancellationToken);

            List<SilaLocationConfigurationDto> result = new();
            foreach (InventoryLocation location in targets)
            {
                List<SilaLocationCapabilityDto> capabilities = SilaLocationConfiguration.ResolveCapabilities(location, all);
                properties.TryGetValue(location.PropertyId, out BuyerProperty? property);
                SilaGoodsIssueCostCenterResolution costCenter = ResolveCostCenter(costCenterRows, location, property);

                SilaLocationReadinessDto readiness = Evaluate(new Inputs
                {
                    Location = location,
                    Capabilities = capabilities,
                    Property = property,
                    Parent = location.ParentLocationId != null && all.TryGetValue(location.ParentLocationId.Value, out InventoryLocation? parent) ? parent : null,
                    StockLevelCount = stockLevels.GetValueOrDefault(location.Id),
                    UserCount = users.GetValueOrDefault(location.Id),
                    CostCenter = costCenter,
                    UtcNow = DateTime.UtcNow
                });

                result.Add(new SilaLocationConfigurationDto
                {
                    LocationId = location.Id,
                    Capabilities = capabilities,
                    Readiness = readiness,
                    ChildCount = children.GetValueOrDefault(location.Id),
                    StockLevelCount = stockLevels.GetValueOrDefault(location.Id)
                });
            }

            return result;
        }

        /// <summary>
        /// The Goods Issue cost center of a location from rows already loaded: the storage mapping, then the plant
        /// mapping, then the cost center saved on the location. Same order as <see cref="SilaGoodsIssueCostCenterRules.ResolveDetailedAsync"/>.
        /// </summary>
        public static SilaGoodsIssueCostCenterResolution ResolveCostCenter(
            IReadOnlyCollection<GoodsIssueCostCenter> rows, InventoryLocation location, BuyerProperty? property)
        {
            string plant = (property?.PlantCode ?? string.Empty).Trim().ToUpperInvariant();
            string storage = (location.StorageLocationCode ?? string.Empty).Trim();
            List<GoodsIssueCostCenter> inProperty = rows
                .Where(x => x.PropertyId == location.PropertyId && (plant.Length == 0 || x.PlantCode == plant))
                .ToList();

            if (storage.Length > 0)
            {
                GoodsIssueCostCenter? storageMatch = inProperty.FirstOrDefault(x =>
                    x.Scope == GoodsIssueCostCenter.SCOPE_STORAGE
                    && string.Equals(x.StorageLocationCode, storage, StringComparison.OrdinalIgnoreCase));
                if (storageMatch != null)
                {
                    return new SilaGoodsIssueCostCenterResolution(storageMatch.CostCenter, SilaGoodsIssueCostCenterResolution.STORAGE_MAPPING, storageMatch.Id);
                }
            }

            GoodsIssueCostCenter? plantMatch = inProperty.FirstOrDefault(x => x.Scope == GoodsIssueCostCenter.SCOPE_PLANT);
            if (plantMatch != null)
            {
                return new SilaGoodsIssueCostCenterResolution(plantMatch.CostCenter, SilaGoodsIssueCostCenterResolution.PLANT_MAPPING, plantMatch.Id);
            }

            return string.IsNullOrWhiteSpace(location.CostCenter)
                ? new SilaGoodsIssueCostCenterResolution(null, SilaGoodsIssueCostCenterResolution.NONE, null)
                : new SilaGoodsIssueCostCenterResolution(location.CostCenter.Trim(), SilaGoodsIssueCostCenterResolution.LOCATION, null);
        }

        /// <summary>Runs the checks that apply to the location's type and enabled capabilities.</summary>
        public static SilaLocationReadinessDto Evaluate(Inputs inputs)
        {
            InventoryLocation location = inputs.Location;
            bool venue = location.LocationType == Common.SILA_LOCATION_VENUE;
            bool inventory = SilaLocationConfiguration.IsEnabled(inputs.Capabilities, SilaLocationConfiguration.INVENTORY);
            bool goodsIssue = SilaLocationConfiguration.IsEnabled(inputs.Capabilities, SilaLocationConfiguration.GOODS_ISSUE);
            List<SilaLocationReadinessCheckDto> checks = new();

            checks.Add(Check("ORG_PROPERTY", "organization", WARNING,
                inputs.Property != null && !string.IsNullOrWhiteSpace(inputs.Property.CompanyCode) && !string.IsNullOrWhiteSpace(inputs.Property.PlantCode),
                "The property has a company code and plant.",
                "The property has no company code or plant.",
                "Maintain the company code and plant on the property."));

            checks.Add(Check("HIERARCHY", "general", ERROR,
                location.ParentLocationId == null || (inputs.Parent != null && inputs.Parent.IsActive && inputs.Parent.PropertyId == location.PropertyId),
                "The parent location is valid.",
                "The parent location is missing, inactive or in another property.",
                "Select an active parent location of the same property."));

            bool expired = location.IsActive && location.EffectiveTo != null && location.EffectiveTo.Value.Date < inputs.UtcNow.Date;
            checks.Add(Check("EFFECTIVE_DATES", "general", ERROR, !expired,
                "The location is within its effective dates.",
                "The location is active after its effective end date.",
                "Extend the effective end date or deactivate the location."));

            if (!venue)
            {
                if (inventory)
                {
                    checks.Add(Check("ORG_STORAGE_LOCATION", "organization", WARNING,
                        !string.IsNullOrWhiteSpace(location.StorageLocationCode),
                        "An ERP storage location is mapped.",
                        "No ERP storage location is mapped to this inventory location.",
                        "Enter the storage location code when the ERP owns the stock balances."));
                    checks.Add(Check("STOCK_LEVELS", "stockLevels", WARNING, inputs.StockLevelCount > 0,
                        "Product stock levels are maintained.",
                        "No product stock levels are maintained.",
                        "Add the materials this location stocks with their minimum, par and reorder levels."));
                }

                if (goodsIssue)
                {
                    checks.Add(Check("GI_COST_CENTER", "goodsIssue", ERROR, !string.IsNullOrWhiteSpace(inputs.CostCenter.CostCenter),
                        "Goods Issue finds a cost center for this location.",
                        "Goods Issue finds no cost center for this location; issues cannot be posted.",
                        "Map a storage or plant cost center, or set the cost center on the location."));
                }

                checks.Add(Check("USER_ACCESS", "access", WARNING, inputs.UserCount > 0,
                    "Users are assigned to the location.",
                    "No user is assigned to the location.",
                    "Assign the users who work at this location."));
            }

            int errors = checks.Count(x => !x.Passed && x.Severity == ERROR);
            int warnings = checks.Count(x => !x.Passed && x.Severity == WARNING);
            return new SilaLocationReadinessDto
            {
                Status = errors > 0 ? NOT_READY : warnings > 0 ? ATTENTION : READY,
                ErrorCount = errors,
                WarningCount = warnings,
                Checks = checks
            };
        }

        private static SilaLocationReadinessCheckDto Check(
            string code, string tab, string severity, bool passed, string okMessage, string failMessage, string action)
        {
            return new SilaLocationReadinessCheckDto
            {
                Code = code,
                Tab = tab,
                Severity = severity,
                Passed = passed,
                Message = passed ? okMessage : failMessage,
                Action = passed ? null : action
            };
        }
    }
}
