namespace Buyer.Domain.Dtos
{
    /// <summary>The effective configuration of one inventory location: capabilities and readiness (Location Master 2.0).</summary>
    public class SilaLocationConfigurationDto
    {
        public Guid LocationId { get; set; }

        public List<SilaLocationCapabilityDto> Capabilities { get; set; } = new();

        public SilaLocationReadinessDto Readiness { get; set; } = new();

        /// <summary>Active direct children of the location (hierarchy).</summary>
        public int ChildCount { get; set; }

        /// <summary>Active product stock level rows of the location.</summary>
        public int StockLevelCount { get; set; }
    }

    /// <summary>One capability of a location with the value in force and where it comes from.</summary>
    public class SilaLocationCapabilityDto
    {
        /// <summary>INVENTORY | RECEIVING | PROCUREMENT | GOODS_ISSUE | STOCK_TRANSFER | RECIPE | MENU_ENGINEERING | PRODUCTION | POS | WASTE_MANAGEMENT | AI_INTELLIGENCE</summary>
        public string Key { get; set; } = string.Empty;

        public bool Enabled { get; set; }

        /// <summary>LOCATION (set on the location) | PARENT (inherited from a parent location) | DEFAULT (derived default).</summary>
        public string Source { get; set; } = string.Empty;

        /// <summary>The location the value comes from when Source is PARENT.</summary>
        public string? SourceLocationName { get; set; }

        /// <summary>True when the location carries its own value that overrides the inherited one.</summary>
        public bool Explicit { get; set; }
    }

    /// <summary>Deterministic readiness of a location: every check has a defined rule, nothing is scored by guess.</summary>
    public class SilaLocationReadinessDto
    {
        /// <summary>READY | ATTENTION | NOT_READY</summary>
        public string Status { get; set; } = string.Empty;

        public int ErrorCount { get; set; }

        public int WarningCount { get; set; }

        public List<SilaLocationReadinessCheckDto> Checks { get; set; } = new();
    }

    public class SilaLocationReadinessCheckDto
    {
        public string Code { get; set; } = string.Empty;

        /// <summary>The configuration tab that fixes the check: general | organization | inventory | stockLevels | goodsIssue | access.</summary>
        public string Tab { get; set; } = string.Empty;

        /// <summary>ERROR | WARNING</summary>
        public string Severity { get; set; } = string.Empty;

        public bool Passed { get; set; }

        public string Message { get; set; } = string.Empty;

        /// <summary>What to do when the check failed.</summary>
        public string? Action { get; set; }
    }

    /// <summary>The cost center Goods Issue would use for a location and which rule decided it.</summary>
    public class SilaLocationCostCenterPreviewDto
    {
        public Guid LocationId { get; set; }

        public string? CostCenter { get; set; }

        /// <summary>STORAGE_MAPPING | PLANT_MAPPING | LOCATION | NONE</summary>
        public string Source { get; set; } = string.Empty;

        public Guid? MappingId { get; set; }
    }
}
