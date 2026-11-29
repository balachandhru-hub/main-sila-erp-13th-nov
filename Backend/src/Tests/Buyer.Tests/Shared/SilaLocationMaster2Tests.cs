using Buyer.Application.Features.Shared;
using Buyer.Domain.Common;
using Buyer.Domain.Dtos;
using Buyer.Domain.Entities;

namespace Buyer.Tests.Shared
{
    public class SilaLocationMaster2Tests
    {
        private static readonly Guid Property = Guid.NewGuid();

        private static InventoryLocation Location(string name, string type = Common.SILA_LOCATION_STORE, Guid? parent = null, Guid? property = null)
        {
            return new InventoryLocation
            {
                Id = Guid.NewGuid(),
                LocationName = name,
                LocationType = type,
                PropertyId = property ?? Property,
                ParentLocationId = parent,
                TransferEnabled = true,
                IsActive = true
            };
        }

        private static Dictionary<Guid, InventoryLocation> Index(params InventoryLocation[] locations)
        {
            return locations.ToDictionary(x => x.Id);
        }

        private static SilaLocationCapabilityDto Capability(List<SilaLocationCapabilityDto> list, string key)
        {
            return list.Single(x => x.Key == key);
        }

        [Fact]
        public void Capabilities_DefaultsFollowTheLocationType()
        {
            InventoryLocation store = Location("Main Store");
            InventoryLocation outlet = Location("Kitchen", Common.SILA_LOCATION_OUTLET);

            List<SilaLocationCapabilityDto> storeCaps = SilaLocationConfiguration.ResolveCapabilities(store, Index(store));
            List<SilaLocationCapabilityDto> outletCaps = SilaLocationConfiguration.ResolveCapabilities(outlet, Index(outlet));

            Assert.True(Capability(storeCaps, SilaLocationConfiguration.RECEIVING).Enabled);
            Assert.False(Capability(outletCaps, SilaLocationConfiguration.RECEIVING).Enabled);
            Assert.Equal(SilaLocationConfiguration.SOURCE_DEFAULT, Capability(storeCaps, SilaLocationConfiguration.RECEIVING).Source);
        }

        [Fact]
        public void Capabilities_ChildInheritsFromTheNearestParentThatSavedAValue()
        {
            InventoryLocation root = Location("Central Kitchen");
            root.RecipeEnabled = true;
            InventoryLocation middle = Location("Hot Section", Common.SILA_LOCATION_OUTLET, root.Id);
            InventoryLocation leaf = Location("Hot Line 1", Common.SILA_LOCATION_OUTLET, middle.Id);

            SilaLocationCapabilityDto recipe = Capability(
                SilaLocationConfiguration.ResolveCapabilities(leaf, Index(root, middle, leaf)), SilaLocationConfiguration.RECIPE);

            Assert.True(recipe.Enabled);
            Assert.Equal(SilaLocationConfiguration.SOURCE_PARENT, recipe.Source);
            Assert.Equal("Central Kitchen", recipe.SourceLocationName);
            Assert.False(recipe.Explicit);
        }

        [Fact]
        public void Capabilities_OwnValueOverridesTheParent()
        {
            InventoryLocation root = Location("Central Kitchen");
            root.RecipeEnabled = true;
            InventoryLocation child = Location("Cold Section", Common.SILA_LOCATION_OUTLET, root.Id);
            child.RecipeEnabled = false;

            SilaLocationCapabilityDto recipe = Capability(
                SilaLocationConfiguration.ResolveCapabilities(child, Index(root, child)), SilaLocationConfiguration.RECIPE);

            Assert.False(recipe.Enabled);
            Assert.True(recipe.Explicit);
            Assert.Equal(SilaLocationConfiguration.SOURCE_LOCATION, recipe.Source);
        }

        [Fact]
        public void Capabilities_ACorruptCycleDoesNotLoopForever()
        {
            InventoryLocation a = Location("A");
            InventoryLocation b = Location("B", parent: a.Id);
            a.ParentLocationId = b.Id;

            List<SilaLocationCapabilityDto> caps = SilaLocationConfiguration.ResolveCapabilities(a, Index(a, b));

            Assert.Equal(SilaLocationConfiguration.SOURCE_DEFAULT, Capability(caps, SilaLocationConfiguration.RECIPE).Source);
        }

        [Fact]
        public void CheckParent_RejectsSelfDescendantOtherPropertyAndInactiveParents()
        {
            InventoryLocation root = Location("Root");
            InventoryLocation child = Location("Child", parent: root.Id);
            InventoryLocation foreign = Location("Foreign", property: Guid.NewGuid());
            InventoryLocation inactive = Location("Closed");
            inactive.IsActive = false;
            List<InventoryLocation> all = new() { root, child, foreign, inactive };

            Assert.NotNull(SilaLocationConfiguration.CheckParent(root.Id, Property, root.Id, all));
            Assert.NotNull(SilaLocationConfiguration.CheckParent(child.Id, Property, root.Id, all));
            Assert.NotNull(SilaLocationConfiguration.CheckParent(foreign.Id, Property, child.Id, all));
            Assert.NotNull(SilaLocationConfiguration.CheckParent(inactive.Id, Property, child.Id, all));
            Assert.Null(SilaLocationConfiguration.CheckParent(root.Id, Property, child.Id, all));
            Assert.Null(SilaLocationConfiguration.CheckParent(null, Property, child.Id, all));
        }

        [Fact]
        public void CheckParent_LimitsTheHierarchyDepth()
        {
            List<InventoryLocation> chain = new() { Location("L0") };
            for (int i = 1; i < SilaLocationConfiguration.MAX_DEPTH; i++)
            {
                chain.Add(Location($"L{i}", parent: chain[i - 1].Id));
            }

            SilaLocationIssue? tooDeep = SilaLocationConfiguration.CheckParent(chain[^1].Id, Property, Guid.NewGuid(), chain);

            Assert.NotNull(tooDeep);
            Assert.Null(SilaLocationConfiguration.CheckParent(chain[^2].Id, Property, Guid.NewGuid(), chain));
        }

        [Fact]
        public void CheckParent_CountsTheBranchBelowTheMovedLocation()
        {
            InventoryLocation moved = Location("Moved");
            InventoryLocation below = Location("Below", parent: moved.Id);
            InventoryLocation deepBelow = Location("Deeper", parent: below.Id);
            List<InventoryLocation> chain = new() { Location("L0") };
            for (int i = 1; i < SilaLocationConfiguration.MAX_DEPTH - 2; i++)
            {
                chain.Add(Location($"L{i}", parent: chain[i - 1].Id));
            }

            List<InventoryLocation> all = chain.Concat(new[] { moved, below, deepBelow }).ToList();

            Assert.NotNull(SilaLocationConfiguration.CheckParent(chain[^1].Id, Property, moved.Id, all));
        }

        [Fact]
        public void CostCenter_StorageMappingWinsOverPlantThenLocation()
        {
            BuyerProperty property = new() { Id = Property, PlantCode = "1060", CompanyCode = "1000" };
            InventoryLocation location = Location("Main Store");
            location.StorageLocationCode = "FL01";
            location.CostCenter = "LOC-CC";
            GoodsIssueCostCenter plant = new() { Id = Guid.NewGuid(), PropertyId = Property, PlantCode = "1060", Scope = GoodsIssueCostCenter.SCOPE_PLANT, CostCenter = "PLANT-CC", IsActive = true };
            GoodsIssueCostCenter storage = new() { Id = Guid.NewGuid(), PropertyId = Property, PlantCode = "1060", Scope = GoodsIssueCostCenter.SCOPE_STORAGE, StorageLocationCode = "FL01", CostCenter = "STORAGE-CC", IsActive = true };

            SilaGoodsIssueCostCenterResolution both = SilaLocationReadiness.ResolveCostCenter(new[] { plant, storage }, location, property);
            SilaGoodsIssueCostCenterResolution plantOnly = SilaLocationReadiness.ResolveCostCenter(new[] { plant }, location, property);
            SilaGoodsIssueCostCenterResolution none = SilaLocationReadiness.ResolveCostCenter(Array.Empty<GoodsIssueCostCenter>(), location, property);
            location.CostCenter = null;
            SilaGoodsIssueCostCenterResolution missing = SilaLocationReadiness.ResolveCostCenter(Array.Empty<GoodsIssueCostCenter>(), location, property);

            Assert.Equal(("STORAGE-CC", SilaGoodsIssueCostCenterResolution.STORAGE_MAPPING), (both.CostCenter, both.Source));
            Assert.Equal(("PLANT-CC", SilaGoodsIssueCostCenterResolution.PLANT_MAPPING), (plantOnly.CostCenter, plantOnly.Source));
            Assert.Equal(("LOC-CC", SilaGoodsIssueCostCenterResolution.LOCATION), (none.CostCenter, none.Source));
            Assert.Null(missing.CostCenter);
            Assert.Equal(SilaGoodsIssueCostCenterResolution.NONE, missing.Source);
        }

        private static SilaLocationReadiness.Inputs Inputs(InventoryLocation location, int stockLevels, int users, string? costCenter, bool propertyMapped = true)
        {
            return new SilaLocationReadiness.Inputs
            {
                Location = location,
                Capabilities = SilaLocationConfiguration.ResolveCapabilities(location, Index(location)),
                Property = propertyMapped ? new BuyerProperty { Id = Property, PlantCode = "1060", CompanyCode = "1000" } : null,
                StockLevelCount = stockLevels,
                UserCount = users,
                CostCenter = new SilaGoodsIssueCostCenterResolution(costCenter, costCenter == null ? SilaGoodsIssueCostCenterResolution.NONE : SilaGoodsIssueCostCenterResolution.PLANT_MAPPING, null),
                UtcNow = new DateTime(2026, 11, 29, 0, 0, 0, DateTimeKind.Utc)
            };
        }

        [Fact]
        public void Readiness_CompleteStoreIsReady()
        {
            InventoryLocation store = Location("Main Store");
            store.StorageLocationCode = "FL01";

            SilaLocationReadinessDto readiness = SilaLocationReadiness.Evaluate(Inputs(store, 12, 2, "CC1"));

            Assert.Equal(SilaLocationReadiness.READY, readiness.Status);
            Assert.All(readiness.Checks, x => Assert.True(x.Passed));
        }

        [Fact]
        public void Readiness_MissingCostCenterBlocksGoodsIssue()
        {
            InventoryLocation store = Location("Main Store");
            store.StorageLocationCode = "FL01";

            SilaLocationReadinessDto readiness = SilaLocationReadiness.Evaluate(Inputs(store, 12, 2, null));

            Assert.Equal(SilaLocationReadiness.NOT_READY, readiness.Status);
            SilaLocationReadinessCheckDto check = readiness.Checks.Single(x => x.Code == "GI_COST_CENTER");
            Assert.False(check.Passed);
            Assert.Equal("goodsIssue", check.Tab);
            Assert.NotNull(check.Action);
        }

        [Fact]
        public void Readiness_GoodsIssueDisabledDoesNotRequireACostCenter()
        {
            InventoryLocation store = Location("Main Store");
            store.StorageLocationCode = "FL01";
            store.GoodsIssueEnabled = false;

            SilaLocationReadinessDto readiness = SilaLocationReadiness.Evaluate(Inputs(store, 12, 2, null));

            Assert.DoesNotContain(readiness.Checks, x => x.Code == "GI_COST_CENTER");
            Assert.Equal(SilaLocationReadiness.READY, readiness.Status);
        }

        [Fact]
        public void Readiness_IncompleteSetupIsAttentionNotBlocking()
        {
            InventoryLocation store = Location("Main Store");

            SilaLocationReadinessDto readiness = SilaLocationReadiness.Evaluate(Inputs(store, 0, 0, "CC1"));

            Assert.Equal(SilaLocationReadiness.ATTENTION, readiness.Status);
            Assert.Equal(0, readiness.ErrorCount);
            Assert.True(readiness.WarningCount >= 3);
        }

        [Fact]
        public void Readiness_VenueHasNoInventoryChecks()
        {
            InventoryLocation venue = Location("Banquet Hall", Common.SILA_LOCATION_VENUE);

            SilaLocationReadinessDto readiness = SilaLocationReadiness.Evaluate(Inputs(venue, 0, 0, null));

            Assert.DoesNotContain(readiness.Checks, x => x.Code is "STOCK_LEVELS" or "GI_COST_CENTER" or "USER_ACCESS");
        }

        [Fact]
        public void Readiness_ActiveAfterEffectiveEndIsAnError()
        {
            InventoryLocation store = Location("Pop-up");
            store.StorageLocationCode = "FL01";
            store.EffectiveTo = new DateTime(2026, 11, 1);

            SilaLocationReadinessDto readiness = SilaLocationReadiness.Evaluate(Inputs(store, 1, 1, "CC1"));

            Assert.Equal(SilaLocationReadiness.NOT_READY, readiness.Status);
            Assert.False(readiness.Checks.Single(x => x.Code == "EFFECTIVE_DATES").Passed);
        }

        [Fact]
        public void CheckGeneral_ValidatesTimesCurrencyAndDates()
        {
            Assert.Null(SilaLocationConfiguration.CheckGeneral(new SilaLocationWriteDto { OpeningTime = "06:00", ClosingTime = "23:30", DefaultCurrency = "inr" }));
            Assert.NotNull(SilaLocationConfiguration.CheckGeneral(new SilaLocationWriteDto { OpeningTime = "25:00" }));
            Assert.NotNull(SilaLocationConfiguration.CheckGeneral(new SilaLocationWriteDto { DefaultCurrency = "RUPEES" }));
            Assert.NotNull(SilaLocationConfiguration.CheckGeneral(new SilaLocationWriteDto { TimeZone = "Mars/Olympus" }));
            Assert.NotNull(SilaLocationConfiguration.CheckGeneral(new SilaLocationWriteDto
            {
                EffectiveFrom = new DateTime(2026, 12, 1),
                EffectiveTo = new DateTime(2026, 11, 1)
            }));
        }

        [Fact]
        public void Apply_LeavesUnsentFieldsAndInheritsOnRequest()
        {
            InventoryLocation location = Location("Main Store");
            location.ShortName = "MS";
            location.RecipeEnabled = true;
            SilaLocationWriteDto request = new() { LocationCategory = "Dry store", InheritCapabilities = new List<string> { SilaLocationConfiguration.RECIPE } };

            SilaLocationConfiguration.Apply(location, request);

            Assert.Equal("MS", location.ShortName);
            Assert.Equal("Dry store", location.LocationCategory);
            Assert.Null(location.RecipeEnabled);
        }

        [Fact]
        public void EmptyText_ClearsASavedValueAndPassesValidation()
        {
            InventoryLocation location = Location("Main Store");
            location.ShortName = "MS";
            location.OpeningTime = "06:00";
            location.DefaultCurrency = "AED";
            SilaLocationWriteDto request = new() { ShortName = " ", OpeningTime = "", DefaultCurrency = "" };

            Assert.Null(SilaLocationConfiguration.CheckGeneral(request));
            SilaLocationConfiguration.Apply(location, request);

            Assert.Null(location.ShortName);
            Assert.Null(location.OpeningTime);
            Assert.Null(location.DefaultCurrency);
        }
    }
}
