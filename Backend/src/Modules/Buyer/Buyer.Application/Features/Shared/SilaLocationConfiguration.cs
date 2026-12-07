using System.Text.RegularExpressions;
using Buyer.Domain.Common;
using Buyer.Domain.Dtos;
using Buyer.Domain.Entities;

namespace Buyer.Application.Features.Shared
{
    /// <summary>
    /// Location Master 2.0 configuration of an inventory location that needs no database call: the capabilities in force
    /// (own value, inherited from a parent location, or the derived default), the general information write rules and the
    /// location hierarchy rules. Business modules read capabilities through <see cref="ResolveCapabilities"/>.
    /// </summary>
    public static class SilaLocationConfiguration
    {
        public const string INVENTORY = "INVENTORY";
        public const string RECEIVING = "RECEIVING";
        public const string PROCUREMENT = "PROCUREMENT";
        public const string GOODS_ISSUE = "GOODS_ISSUE";
        public const string STOCK_TRANSFER = "STOCK_TRANSFER";
        public const string RECIPE = "RECIPE";
        public const string MENU_ENGINEERING = "MENU_ENGINEERING";
        public const string PRODUCTION = "PRODUCTION";
        public const string POS = "POS";
        public const string WASTE_MANAGEMENT = "WASTE_MANAGEMENT";
        public const string AI_INTELLIGENCE = "AI_INTELLIGENCE";

        public const string SOURCE_LOCATION = "LOCATION";
        public const string SOURCE_PARENT = "PARENT";
        public const string SOURCE_DEFAULT = "DEFAULT";

        /// <summary>Deepest location hierarchy accepted (location, parent, grandparent, ...).</summary>
        public const int MAX_DEPTH = 6;

        public static readonly string[] CapabilityKeys =
        {
            INVENTORY, RECEIVING, PROCUREMENT, GOODS_ISSUE, STOCK_TRANSFER, RECIPE, MENU_ENGINEERING, PRODUCTION, POS,
            WASTE_MANAGEMENT, AI_INTELLIGENCE
        };

        private static readonly Regex TimeOfDay = new(@"^([01]\d|2[0-3]):[0-5]\d$", RegexOptions.Compiled);
        private static readonly Regex Currency = new(@"^[A-Za-z]{3}$", RegexOptions.Compiled);

        private const int MAX_TEXT = 200;

        /// <summary>
        /// The capabilities of a location. Inventory, stock transfer, POS and goods issue keep honouring the flags the
        /// location already carries; the new capabilities use the value saved on the location, else the nearest parent
        /// location that saved one, else a default. A parent never makes its stock available to a child: this only
        /// resolves which operations are configured.
        /// </summary>
        public static List<SilaLocationCapabilityDto> ResolveCapabilities(
            InventoryLocation location, IReadOnlyDictionary<Guid, InventoryLocation> locations)
        {
            bool venue = location.LocationType == Common.SILA_LOCATION_VENUE;
            bool inventory = !venue && (location.InventoryEnabled ?? true);
            bool store = location.LocationType == Common.SILA_LOCATION_STORE;

            return new List<SilaLocationCapabilityDto>
            {
                Own(INVENTORY, location.InventoryEnabled, inventory, SOURCE_DEFAULT),
                Inherit(RECEIVING, location, locations, x => x.ReceivingEnabled, inventory && store),
                Inherit(PROCUREMENT, location, locations, x => x.ProcurementEnabled, inventory && store),
                Inherit(GOODS_ISSUE, location, locations, x => x.GoodsIssueEnabled, inventory && (location.ConsumptionEnabled ?? true)),
                new SilaLocationCapabilityDto
                {
                    Key = STOCK_TRANSFER, Enabled = !venue && location.TransferEnabled, Source = SOURCE_LOCATION, Explicit = true
                },
                Inherit(RECIPE, location, locations, x => x.RecipeEnabled, false),
                Inherit(MENU_ENGINEERING, location, locations, x => x.MenuEngineeringEnabled, false),
                Inherit(PRODUCTION, location, locations, x => x.ProductionEnabled, false),
                Inherit(POS, location, locations, x => x.PosEnabled, !venue && location.SalesEnabled),
                Inherit(WASTE_MANAGEMENT, location, locations, x => x.WasteManagementEnabled, inventory),
                Inherit(AI_INTELLIGENCE, location, locations, x => x.AiIntelligenceEnabled, false)
            };
        }

        /// <summary>True when the capability is enabled for the location.</summary>
        public static bool IsEnabled(IEnumerable<SilaLocationCapabilityDto> capabilities, string key)
        {
            return capabilities.Any(x => x.Key == key && x.Enabled);
        }

        private static SilaLocationCapabilityDto Own(string key, bool? explicitValue, bool fallback, string defaultSource)
        {
            return new SilaLocationCapabilityDto
            {
                Key = key,
                Enabled = explicitValue ?? fallback,
                Source = explicitValue.HasValue ? SOURCE_LOCATION : defaultSource,
                Explicit = explicitValue.HasValue
            };
        }

        private static SilaLocationCapabilityDto Inherit(
            string key,
            InventoryLocation location,
            IReadOnlyDictionary<Guid, InventoryLocation> locations,
            Func<InventoryLocation, bool?> read,
            bool defaultValue)
        {
            bool? own = read(location);
            if (own.HasValue)
            {
                return new SilaLocationCapabilityDto { Key = key, Enabled = own.Value, Source = SOURCE_LOCATION, Explicit = true };
            }

            HashSet<Guid> visited = new() { location.Id };
            InventoryLocation current = location;
            for (int depth = 0; depth < MAX_DEPTH && current.ParentLocationId != null; depth++)
            {
                if (!visited.Add(current.ParentLocationId.Value)
                    || !locations.TryGetValue(current.ParentLocationId.Value, out InventoryLocation? parent))
                {
                    break;
                }

                bool? inherited = read(parent);
                if (inherited.HasValue)
                {
                    return new SilaLocationCapabilityDto
                    {
                        Key = key, Enabled = inherited.Value, Source = SOURCE_PARENT, SourceLocationName = parent.LocationName
                    };
                }

                current = parent;
            }

            return new SilaLocationCapabilityDto { Key = key, Enabled = defaultValue, Source = SOURCE_DEFAULT };
        }

        /// <summary>Checks the general information and capability part of a write and normalizes it. Null when valid.</summary>
        public static SilaLocationIssue? CheckGeneral(SilaLocationWriteDto request)
        {
            request.ShortName = Clean(request.ShortName);
            request.LocationCategory = Clean(request.LocationCategory);
            request.BusinessUnit = Clean(request.BusinessUnit);
            request.LocationManager = Clean(request.LocationManager);
            request.ContactPerson = Clean(request.ContactPerson);
            request.ContactDetails = Clean(request.ContactDetails);
            request.Address = Clean(request.Address);
            request.TimeZone = Clean(request.TimeZone);
            request.OperatingCalendar = Clean(request.OperatingCalendar);
            request.OpeningTime = Clean(request.OpeningTime);
            request.ClosingTime = Clean(request.ClosingTime);
            request.PurchasingOrganization = Clean(request.PurchasingOrganization);
            request.PurchasingGroup = Clean(request.PurchasingGroup);
            request.Department = Clean(request.Department);
            request.ControllingArea = Clean(request.ControllingArea);
            request.ValuationArea = Clean(request.ValuationArea);
            request.DefaultCurrency = Clean(request.DefaultCurrency)?.ToUpperInvariant();
            request.PhysicalAddress = Clean(request.PhysicalAddress);
            request.LocationTypeCode = Clean(request.LocationTypeCode)?.ToUpperInvariant();

            string?[] texts =
            {
                request.ShortName, request.LocationCategory, request.BusinessUnit, request.LocationManager, request.ContactPerson,
                request.OperatingCalendar, request.Department, request.PurchasingOrganization, request.PurchasingGroup,
                request.ControllingArea, request.ValuationArea
            };
            if (texts.Any(x => x != null && x.Length > MAX_TEXT) || (request.Address?.Length ?? 0) > 300 || (request.ContactDetails?.Length ?? 0) > 200)
            {
                return SilaLocationIssue.Of(SilaLocationIssue.BAD_REQUEST, "A location field is too long.",
                    "Shorten the general information or organization fields of the location.");
            }

            if (!string.IsNullOrEmpty(request.LocationTypeCode)
                && (request.LocationTypeCode == SilaLocationTypeCatalog.PROPERTY
                    || !SilaLocationTypeCatalog.Defaults.Any(x => x.Code == request.LocationTypeCode)))
            {
                return SilaLocationIssue.Of(SilaLocationIssue.BAD_REQUEST, "Invalid location type.",
                    request.LocationTypeCode == SilaLocationTypeCatalog.PROPERTY
                        ? "A property is not an operational location; maintain it as a property."
                        : "Select a location type from the location type list.");
            }

            if ((request.PhysicalAddress?.Length ?? 0) > 300)
            {
                return SilaLocationIssue.Of(SilaLocationIssue.BAD_REQUEST, "A location field is too long.", "Shorten the physical address of the location.");
            }

            if (!string.IsNullOrEmpty(request.DefaultCurrency) && !Currency.IsMatch(request.DefaultCurrency))
            {
                return SilaLocationIssue.Of(SilaLocationIssue.BAD_REQUEST, "Invalid currency.", "Use a three letter currency code such as AED.");
            }

            foreach (string? time in new[] { request.OpeningTime, request.ClosingTime })
            {
                if (!string.IsNullOrEmpty(time) && !TimeOfDay.IsMatch(time))
                {
                    return SilaLocationIssue.Of(SilaLocationIssue.BAD_REQUEST, "Invalid operating time.", "Use the 24 hour format HH:mm, for example 06:30.");
                }
            }

            if (request.TimeZone != null && request.TimeZone.Length > 0 && !IsKnownTimeZone(request.TimeZone))
            {
                return SilaLocationIssue.Of(SilaLocationIssue.BAD_REQUEST, "Unknown time zone.", "Use a time zone id such as Asia/Dubai.");
            }

            if (request.EffectiveFrom != null && request.EffectiveTo != null && request.EffectiveTo.Value.Date < request.EffectiveFrom.Value.Date)
            {
                return SilaLocationIssue.Of(SilaLocationIssue.BAD_REQUEST, "Invalid effective dates.", "The effective end date cannot be before the effective start date.");
            }

            if (request.InheritCapabilities != null)
            {
                request.InheritCapabilities = request.InheritCapabilities
                    .Select(x => (x ?? string.Empty).Trim().ToUpperInvariant())
                    .Where(x => x.Length > 0)
                    .Distinct()
                    .ToList();
                string? unknown = request.InheritCapabilities.FirstOrDefault(x => !InheritableKeys.Contains(x));
                if (unknown != null)
                {
                    return SilaLocationIssue.Of(SilaLocationIssue.BAD_REQUEST, "Unknown capability.", $"{unknown} cannot return to the inherited value.");
                }
            }

            return null;
        }

        private static readonly string[] InheritableKeys =
        {
            RECEIVING, PROCUREMENT, GOODS_ISSUE, RECIPE, MENU_ENGINEERING, PRODUCTION, POS, WASTE_MANAGEMENT, AI_INTELLIGENCE
        };

        /// <summary>
        /// The parent rules: the parent is an active location of the same property, never the location itself or one of
        /// its own descendants (no circular hierarchy), and the hierarchy stays within <see cref="MAX_DEPTH"/> levels.
        /// A VENUE sits directly under its property and never has a parent.
        /// </summary>
        public static SilaLocationIssue? CheckParent(
            Guid? parentLocationId, Guid propertyId, Guid? currentLocationId, IReadOnlyList<InventoryLocation> locations)
        {
            if (parentLocationId == null)
            {
                return null;
            }

            Dictionary<Guid, InventoryLocation> byId = locations.GroupBy(x => x.Id).ToDictionary(x => x.Key, x => x.First());
            if (!byId.TryGetValue(parentLocationId.Value, out InventoryLocation? parent) || !parent.IsActive)
            {
                return SilaLocationIssue.Of(SilaLocationIssue.BAD_REQUEST, "Parent location not found.", "Select an active location of the same property as the parent, or no parent.");
            }

            if (parent.Id == currentLocationId)
            {
                return SilaLocationIssue.Of(SilaLocationIssue.BAD_REQUEST, "Circular hierarchy.", "A location cannot be its own parent.");
            }

            if (parent.PropertyId != propertyId)
            {
                return SilaLocationIssue.Of(SilaLocationIssue.BAD_REQUEST, "Parent of another property.", "Select a parent location of the same property as the location.");
            }

            int depth = 1;
            InventoryLocation cursor = parent;
            HashSet<Guid> visited = new() { parent.Id };
            while (cursor.ParentLocationId != null)
            {
                if (cursor.ParentLocationId == currentLocationId)
                {
                    return SilaLocationIssue.Of(SilaLocationIssue.BAD_REQUEST, "Circular hierarchy.",
                        "The selected parent sits below this location; choose a location outside its own branch.");
                }

                if (!byId.TryGetValue(cursor.ParentLocationId.Value, out InventoryLocation? next) || !visited.Add(next.Id))
                {
                    break;
                }

                cursor = next;
                depth++;
            }

            if (depth + SubtreeDepth(currentLocationId, locations) >= MAX_DEPTH)
            {
                return SilaLocationIssue.Of(SilaLocationIssue.BAD_REQUEST, "Hierarchy too deep.", $"A location hierarchy has at most {MAX_DEPTH} levels.");
            }

            return null;
        }

        /// <summary>Levels of active descendants below the location (0 without children).</summary>
        public static int SubtreeDepth(Guid? locationId, IReadOnlyList<InventoryLocation> locations)
        {
            if (locationId == null)
            {
                return 0;
            }

            ILookup<Guid, InventoryLocation> children = locations
                .Where(x => x.IsActive && x.ParentLocationId != null)
                .ToLookup(x => x.ParentLocationId!.Value);
            int Walk(Guid id, HashSet<Guid> seen)
            {
                int deepest = 0;
                foreach (InventoryLocation child in children[id])
                {
                    if (seen.Add(child.Id))
                    {
                        deepest = Math.Max(deepest, 1 + Walk(child.Id, seen));
                    }
                }

                return deepest;
            }

            return Walk(locationId.Value, new HashSet<Guid> { locationId.Value });
        }

        /// <summary>Copies the general information, organization and capability part of a validated write onto the location.</summary>
        public static void Apply(InventoryLocation location, SilaLocationWriteDto request)
        {
            location.ShortName = Keep(location.ShortName, request.ShortName);
            location.LocationCategory = Keep(location.LocationCategory, request.LocationCategory);
            location.BusinessUnit = Keep(location.BusinessUnit, request.BusinessUnit);
            location.LocationManager = Keep(location.LocationManager, request.LocationManager);
            location.ContactPerson = Keep(location.ContactPerson, request.ContactPerson);
            location.ContactDetails = Keep(location.ContactDetails, request.ContactDetails);
            location.Address = Keep(location.Address, request.Address);
            location.TimeZone = Keep(location.TimeZone, request.TimeZone);
            location.OperatingCalendar = Keep(location.OperatingCalendar, request.OperatingCalendar);
            location.OpeningTime = Keep(location.OpeningTime, request.OpeningTime);
            location.ClosingTime = Keep(location.ClosingTime, request.ClosingTime);
            location.PurchasingOrganization = Keep(location.PurchasingOrganization, request.PurchasingOrganization);
            location.PurchasingGroup = Keep(location.PurchasingGroup, request.PurchasingGroup);
            location.Department = Keep(location.Department, request.Department);
            location.ControllingArea = Keep(location.ControllingArea, request.ControllingArea);
            location.ValuationArea = Keep(location.ValuationArea, request.ValuationArea);
            location.DefaultCurrency = Keep(location.DefaultCurrency, request.DefaultCurrency);
            location.PhysicalAddress = Keep(location.PhysicalAddress, Clean(request.PhysicalAddress));
            location.LocationTypeCode = Keep(location.LocationTypeCode, Clean(request.LocationTypeCode)?.ToUpperInvariant());
            if (request.ManagerUserId != null)
            {
                location.ManagerUserId = request.ManagerUserId == Guid.Empty ? null : request.ManagerUserId;
                location.ManagerUserType = location.ManagerUserId == null ? null : (Clean(request.ManagerUserType)?.ToUpperInvariant() ?? "CLOUD");
            }

            if (request.ContactUserId != null)
            {
                location.ContactUserId = request.ContactUserId == Guid.Empty ? null : request.ContactUserId;
                location.ContactUserType = location.ContactUserId == null ? null : (Clean(request.ContactUserType)?.ToUpperInvariant() ?? "CLOUD");
            }

            if (request.FieldOrigins != null)
            {
                location.FieldOrigins = SilaOrganizationDefaults.WriteOrigins(request.FieldOrigins);
            }

            location.EffectiveFrom = request.EffectiveFrom ?? location.EffectiveFrom;
            location.EffectiveTo = request.EffectiveTo ?? location.EffectiveTo;

            location.ReceivingEnabled = request.ReceivingEnabled ?? location.ReceivingEnabled;
            location.ProcurementEnabled = request.ProcurementEnabled ?? location.ProcurementEnabled;
            location.GoodsIssueEnabled = request.GoodsIssueEnabled ?? location.GoodsIssueEnabled;
            location.RecipeEnabled = request.RecipeEnabled ?? location.RecipeEnabled;
            location.MenuEngineeringEnabled = request.MenuEngineeringEnabled ?? location.MenuEngineeringEnabled;
            location.ProductionEnabled = request.ProductionEnabled ?? location.ProductionEnabled;
            location.PosEnabled = request.PosEnabled ?? location.PosEnabled;
            location.WasteManagementEnabled = request.WasteManagementEnabled ?? location.WasteManagementEnabled;
            location.AiIntelligenceEnabled = request.AiIntelligenceEnabled ?? location.AiIntelligenceEnabled;

            foreach (string key in request.InheritCapabilities ?? new List<string>())
            {
                switch (key)
                {
                    case RECEIVING: location.ReceivingEnabled = null; break;
                    case PROCUREMENT: location.ProcurementEnabled = null; break;
                    case GOODS_ISSUE: location.GoodsIssueEnabled = null; break;
                    case RECIPE: location.RecipeEnabled = null; break;
                    case MENU_ENGINEERING: location.MenuEngineeringEnabled = null; break;
                    case PRODUCTION: location.ProductionEnabled = null; break;
                    case POS: location.PosEnabled = null; break;
                    case WASTE_MANAGEMENT: location.WasteManagementEnabled = null; break;
                    case AI_INTELLIGENCE: location.AiIntelligenceEnabled = null; break;
                }
            }
        }

        private static string? Clean(string? value) => value?.Trim();

        /// <summary>Null keeps the saved text; an empty string clears it.</summary>
        private static string? Keep(string? saved, string? requested)
        {
            if (requested == null)
            {
                return saved;
            }

            return requested.Length == 0 ? null : requested;
        }

        public static bool IsKnownTimeZone(string id)
        {
            try
            {
                TimeZoneInfo.FindSystemTimeZoneById(id);
                return true;
            }
            catch (Exception ex) when (ex is TimeZoneNotFoundException or InvalidTimeZoneException)
            {
                return false;
            }
        }
    }
}
