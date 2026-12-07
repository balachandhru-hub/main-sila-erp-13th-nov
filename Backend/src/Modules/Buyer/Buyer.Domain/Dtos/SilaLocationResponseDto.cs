namespace Buyer.Domain.Dtos
{
    /// <summary>An inventory location (store or outlet) of a property.</summary>
    public class SilaLocationResponseDto
    {
        public Guid Id { get; set; }
        public string LocationCode { get; set; } = string.Empty;
        public string LocationName { get; set; } = string.Empty;
        /// <summary>STORE | OUTLET | VENUE</summary>
        public string LocationType { get; set; } = string.Empty;
        public Guid PropertyId { get; set; }
        public string PropertyName { get; set; } = string.Empty;
        public Guid? OutletId { get; set; }
        public string? OutletName { get; set; }
        /// <summary>BEVERAGE | FOOD | TOBACCO | GENERAL, stores only.</summary>
        public string? StoreCategory { get; set; }
        /// <summary>SAP storage location code.</summary>
        public string? StorageLocationCode { get; set; }
        public bool TransferEnabled { get; set; }
        public bool SalesEnabled { get; set; }
        /// <summary>The VENUE the location sits in, if any.</summary>
        public Guid? ParentLocationId { get; set; }
        public string? ParentLocationName { get; set; }
        public string? GlAccount { get; set; }
        public string? CostCenter { get; set; }
        public string? ProfitCenter { get; set; }
        /// <summary>Users assigned to the location directly.</summary>
        public int UserCount { get; set; }

        public string? Description { get; set; }
        public bool InventoryEnabled { get; set; }
        public bool ConsumptionEnabled { get; set; }

        /// <summary>ACTIVE | INACTIVE (deactivated).</summary>
        public string Status { get; set; } = string.Empty;

        /// <summary>Company code of the property.</summary>
        public string? CompanyCode { get; set; }

        /// <summary>Plant code of the property (often same as company code for FIVE).</summary>
        public string? PlantCode { get; set; }

        /// <summary>The caller's own location. Live inventory opens on this assignment.</summary>
        public bool Assigned { get; set; }

        // Location Master 2.0 - general information. The saved value, if any.
        public string? ShortName { get; set; }
        public string? LocationCategory { get; set; }
        public string? BusinessUnit { get; set; }
        public string? LocationManager { get; set; }
        public string? ContactPerson { get; set; }
        public string? ContactDetails { get; set; }
        public string? Address { get; set; }
        /// <summary>Time zone id, e.g. Asia/Dubai.</summary>
        public string? TimeZone { get; set; }
        public string? OperatingCalendar { get; set; }
        /// <summary>HH:mm (24 hour) in the location time zone.</summary>
        public string? OpeningTime { get; set; }
        public string? ClosingTime { get; set; }
        public DateTime? EffectiveFrom { get; set; }
        public DateTime? EffectiveTo { get; set; }

        // Organization assignment beyond company code / plant / storage location / cost and profit center.
        public string? PurchasingOrganization { get; set; }
        public string? PurchasingGroup { get; set; }
        public string? Department { get; set; }
        public string? ControllingArea { get; set; }
        public string? ValuationArea { get; set; }
        /// <summary>ISO 4217 code, e.g. AED.</summary>
        public string? DefaultCurrency { get; set; }

        // Location Master 2.1
        public string? LocationTypeCode { get; set; }
        public Guid? ManagerUserId { get; set; }
        public string? ManagerUserType { get; set; }
        public Guid? ContactUserId { get; set; }
        public string? ContactUserType { get; set; }
        public string? PhysicalAddress { get; set; }
        public Dictionary<string, string> FieldOrigins { get; set; } = new Dictionary<string, string>();
        public Guid? PlantId { get; set; }
        public string? PlantName { get; set; }
        public Guid? CompanyCodeId { get; set; }
        /// <summary>True when the location sits under another location (a legacy nested structure to review).</summary>
        public bool HasNestedParent { get; set; }
    }
}
