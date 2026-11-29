using System.Text.Json;
using Buyer.Domain.Dtos;
using Buyer.Domain.Entities;

namespace Buyer.Application.Features.Shared
{
    /// <summary>
    /// The one list of location type templates (Location Master 2.1). The built-in templates are defined here once; the
    /// frontend reads them through the API. A buyer can customize a template, which is saved as an override row and merged
    /// over the built-in values here.
    /// </summary>
    public static class SilaLocationTypeCatalog
    {
        public const string PROPERTY = "PROPERTY";
        public const string PARENT_COMPANY_CODE = "COMPANY_CODE";
        public const string PARENT_PROPERTY = "PROPERTY";
        public const string STORAGE_NOT_APPLICABLE = "NOT_APPLICABLE";
        public const string STORAGE_OPTIONAL = "OPTIONAL";
        public const string STORAGE_REQUIRED = "REQUIRED";

        private const string STORE = "STORE";
        private const string OUTLET = "OUTLET";

        private static readonly string[] AllCapabilities = SilaLocationConfiguration.CapabilityKeys;

        private static SilaLocationTypeTemplateDto T(
            int order, string code, string name, string baseType, string? storeCategory, string storage, string[] capabilities, string[] features,
            string? category = null, string? businessUnit = null)
        {
            return new SilaLocationTypeTemplateDto
            {
                Code = code,
                Name = name,
                BaseType = baseType,
                ParentType = baseType == PROPERTY ? PARENT_COMPANY_CODE : PARENT_PROPERTY,
                DefaultCategory = category ?? name,
                DefaultBusinessUnit = businessUnit ?? name,
                DefaultStoreCategory = storeCategory,
                StorageLocation = storage,
                Capabilities = capabilities.ToList(),
                Features = features.ToList(),
                SortOrder = order,
                IsActive = true
            };
        }

        private const string INV = SilaLocationConfiguration.INVENTORY;
        private const string RCV = SilaLocationConfiguration.RECEIVING;
        private const string PRC = SilaLocationConfiguration.PROCUREMENT;
        private const string GI = SilaLocationConfiguration.GOODS_ISSUE;
        private const string TRF = SilaLocationConfiguration.STOCK_TRANSFER;
        private const string RCP = SilaLocationConfiguration.RECIPE;
        private const string MNU = SilaLocationConfiguration.MENU_ENGINEERING;
        private const string PRD = SilaLocationConfiguration.PRODUCTION;
        private const string POS = SilaLocationConfiguration.POS;
        private const string WST = SilaLocationConfiguration.WASTE_MANAGEMENT;

        public static readonly IReadOnlyList<SilaLocationTypeTemplateDto> Defaults = new List<SilaLocationTypeTemplateDto>
        {
            T(1, PROPERTY, "Property", PROPERTY, null, STORAGE_NOT_APPLICABLE, AllCapabilities, new[] { "Organization container", "Configuration inherited by its locations" }),
            T(2, "CENTRAL_WAREHOUSE", "Central Warehouse", STORE, "GENERAL", STORAGE_REQUIRED, new[] { INV, RCV, TRF }, new[] { "Distribution", "Replenishment" }),
            T(3, "MAIN_STORE", "Main Store", STORE, "FOOD", STORAGE_REQUIRED, new[] { PRC, INV, RCV, GI, TRF }, new[] { "GRN", "Transfers" }),
            T(4, "SUB_STORE", "Sub Store", STORE, "GENERAL", STORAGE_OPTIONAL, new[] { INV, TRF, GI }, new[] { "Internal replenishment", "Consumption" }),
            T(5, "DRY_STORE", "Dry Store", STORE, "FOOD", STORAGE_OPTIONAL, new[] { INV, TRF }, new[] { "Storage capacity", "Replenishment" }),
            T(6, "COLD_STORE", "Cold Store", STORE, "FOOD", STORAGE_OPTIONAL, new[] { INV, TRF }, new[] { "Batch management", "Expiry tracking", "FEFO picking", "Temperature monitoring", "Shelf-life alerts" }),
            T(7, "BEVERAGE_STORE", "Beverage Store", STORE, "BEVERAGE", STORAGE_OPTIONAL, new[] { INV, GI, TRF }, new[] { "Bottle inventory", "Reconciliation" }),
            T(8, "KITCHEN", "Kitchen", STORE, "FOOD", STORAGE_OPTIONAL, new[] { INV, RCP, PRD, GI, WST }, new[] { "Ingredient consumption", "Waste recording" }),
            T(9, "CENTRAL_KITCHEN", "Central Kitchen", STORE, "FOOD", STORAGE_OPTIONAL, new[] { INV, RCP, PRD, TRF, WST }, new[] { "Batch management", "Distribution" }),
            T(10, "RESTAURANT", "Restaurant", OUTLET, null, STORAGE_OPTIONAL, new[] { MNU, POS, GI }, new[] { "Consumption", "Profitability" }),
            T(11, "BAR", "Bar", OUTLET, null, STORAGE_OPTIONAL, new[] { INV, RCP, POS, GI }, new[] { "Beverage recipes", "Consumption" }),
            T(12, "BANQUET", "Banquet", OUTLET, null, STORAGE_OPTIONAL, new[] { MNU, PRD, GI }, new[] { "Event menus", "Event consumption" }),
            T(13, "OUTLET", "Outlet", OUTLET, null, STORAGE_OPTIONAL, new[] { INV, MNU, POS, GI }, new[] { "Demand", "Sales", "Cost control" }),
            T(14, "RECEIVING_AREA", "Receiving Area", STORE, "GENERAL", STORAGE_OPTIONAL, new[] { RCV, TRF }, new[] { "GRN", "Inspection", "Putaway" }),
            T(15, "QUARANTINE_STORE", "Quarantine Store", STORE, "GENERAL", STORAGE_OPTIONAL, new[] { INV, TRF }, new[] { "Blocked stock", "Inspection", "Controlled release" }),
            T(16, "WASTE_LOCATION", "Waste Location", STORE, "GENERAL", STORAGE_OPTIONAL, new[] { INV, WST }, new[] { "Waste recording", "Disposal", "Reconciliation" }),
            T(17, "VIRTUAL_LOCATION", "Virtual Location", STORE, "GENERAL", STORAGE_OPTIONAL, Array.Empty<string>(), new[] { "Logical inventory or operational mapping" })
        };

        /// <summary>The built-in templates with the buyer's saved overrides applied, in display order.</summary>
        public static List<SilaLocationTypeTemplateDto> Merge(IEnumerable<SilaLocationLookup> overrides)
        {
            Dictionary<string, SilaLocationLookup> byCode = overrides.GroupBy(x => x.Code).ToDictionary(x => x.Key, x => x.First());
            List<SilaLocationTypeTemplateDto> result = new List<SilaLocationTypeTemplateDto>();
            foreach (SilaLocationTypeTemplateDto builtIn in Defaults)
            {
                SilaLocationTypeTemplateDto template = Clone(builtIn);
                if (byCode.TryGetValue(builtIn.Code, out SilaLocationLookup? row))
                {
                    ApplyOverride(template, row);
                }

                result.Add(template);
            }

            return result.OrderBy(x => x.SortOrder).ToList();
        }

        public static SilaLocationTypeTemplateDto? Find(IEnumerable<SilaLocationLookup> overrides, string? code)
        {
            string key = (code ?? string.Empty).Trim().ToUpperInvariant();
            return key.Length == 0 ? null : Merge(overrides).FirstOrDefault(x => x.Code == key);
        }

        /// <summary>The parts of a template a buyer can customize; the code, base type and parent type stay fixed.</summary>
        public class Override
        {
            public string? DefaultCategory { get; set; }
            public string? DefaultBusinessUnit { get; set; }
            public string? DefaultStoreCategory { get; set; }
            public List<string>? Capabilities { get; set; }
            public List<string>? Features { get; set; }
            public string? StorageLocation { get; set; }
        }

        public static string ToJson(Override value) => JsonSerializer.Serialize(value);

        private static void ApplyOverride(SilaLocationTypeTemplateDto template, SilaLocationLookup row)
        {
            template.IsActive = row.IsActive;
            template.IsCustomized = true;
            if (string.IsNullOrWhiteSpace(row.ConfigJson))
            {
                return;
            }

            try
            {
                Override? value = JsonSerializer.Deserialize<Override>(row.ConfigJson);
                if (value == null)
                {
                    return;
                }

                template.DefaultCategory = string.IsNullOrWhiteSpace(value.DefaultCategory) ? template.DefaultCategory : value.DefaultCategory.Trim();
                template.DefaultBusinessUnit = string.IsNullOrWhiteSpace(value.DefaultBusinessUnit) ? template.DefaultBusinessUnit : value.DefaultBusinessUnit.Trim();
                template.DefaultStoreCategory = string.IsNullOrWhiteSpace(value.DefaultStoreCategory) ? template.DefaultStoreCategory : value.DefaultStoreCategory.Trim().ToUpperInvariant();
                if (value.Capabilities != null)
                {
                    template.Capabilities = value.Capabilities.Where(x => AllCapabilities.Contains(x)).Distinct().ToList();
                }

                if (value.Features != null)
                {
                    template.Features = value.Features.Select(x => x.Trim()).Where(x => x.Length > 0).Distinct().ToList();
                }

                if (value.StorageLocation == STORAGE_NOT_APPLICABLE || value.StorageLocation == STORAGE_OPTIONAL || value.StorageLocation == STORAGE_REQUIRED)
                {
                    template.StorageLocation = value.StorageLocation;
                }
            }
            catch (JsonException)
            {
                // A damaged override leaves the built-in template in force.
            }
        }

        private static SilaLocationTypeTemplateDto Clone(SilaLocationTypeTemplateDto source)
        {
            return new SilaLocationTypeTemplateDto
            {
                Code = source.Code,
                Name = source.Name,
                BaseType = source.BaseType,
                ParentType = source.ParentType,
                DefaultCategory = source.DefaultCategory,
                DefaultBusinessUnit = source.DefaultBusinessUnit,
                DefaultStoreCategory = source.DefaultStoreCategory,
                Capabilities = source.Capabilities.ToList(),
                Features = source.Features.ToList(),
                StorageLocation = source.StorageLocation,
                SortOrder = source.SortOrder,
                IsActive = true
            };
        }
    }
}
