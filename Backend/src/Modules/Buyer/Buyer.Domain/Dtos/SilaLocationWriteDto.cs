namespace Buyer.Domain.Dtos
{
    /// <summary>Creates or updates an inventory location.</summary>
    public class SilaLocationWriteDto
    {
        /// <summary>A property (BuyerProperty) of the buyer.</summary>
        public Guid PropertyId { get; set; }
        /// <summary>Unique per buyer.</summary>
        public string LocationCode { get; set; } = string.Empty;
        public string LocationName { get; set; } = string.Empty;
        /// <summary>STORE | OUTLET | VENUE</summary>
        public string LocationType { get; set; } = string.Empty;
        /// <summary>Required for OUTLET: an outlet of the same property. One location per outlet.</summary>
        public Guid? OutletId { get; set; }
        /// <summary>Required for STORE: BEVERAGE | FOOD | TOBACCO | GENERAL.</summary>
        public string? StoreCategory { get; set; }
        /// <summary>SAP storage location code.</summary>
        public string? StorageLocationCode { get; set; }
        public bool TransferEnabled { get; set; }
        public bool SalesEnabled { get; set; }
        /// <summary>STORE/OUTLET only: a VENUE location of the same property the location sits in.</summary>
        public Guid? ParentLocationId { get; set; }
        /// <summary>General ledger account of the location.</summary>
        public string? GlAccount { get; set; }
        public string? CostCenter { get; set; }
        public string? ProfitCenter { get; set; }

        /// <summary>Null keeps the saved description; empty clears it.</summary>
        public string? Description { get; set; }

        /// <summary>Null keeps the saved value (enabled for a new location).</summary>
        public bool? InventoryEnabled { get; set; }

        /// <summary>Null keeps the saved value (enabled for a new location).</summary>
        public bool? ConsumptionEnabled { get; set; }

        // Location Master 2.0 - general information. Null keeps the saved value; an empty string clears it.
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

        // Capabilities. Null keeps the saved value; list a key in InheritCapabilities to clear an explicit value.
        public bool? ReceivingEnabled { get; set; }
        public bool? ProcurementEnabled { get; set; }
        public bool? GoodsIssueEnabled { get; set; }
        public bool? RecipeEnabled { get; set; }
        public bool? MenuEngineeringEnabled { get; set; }
        public bool? ProductionEnabled { get; set; }
        public bool? PosEnabled { get; set; }
        public bool? WasteManagementEnabled { get; set; }
        public bool? AiIntelligenceEnabled { get; set; }
        /// <summary>Capability keys (RECEIVING, PROCUREMENT, ...) that go back to the inherited / default value.</summary>
        public List<string>? InheritCapabilities { get; set; }

        // Location Master 2.1
        /// <summary>Location type template code (MAIN_STORE, KITCHEN...). PROPERTY is not accepted: a property is maintained through the property service.</summary>
        public string? LocationTypeCode { get; set; }
        /// <summary>User Master id of the location manager. Null keeps the saved value; an empty Guid clears it.</summary>
        public Guid? ManagerUserId { get; set; }
        public string? ManagerUserType { get; set; }
        /// <summary>User Master id of the contact person. Null keeps the saved value; an empty Guid clears it.</summary>
        public Guid? ContactUserId { get; set; }
        public string? ContactUserType { get; set; }
        /// <summary>The postal or delivery address (the generated organizational address is <see cref="Address"/>).</summary>
        public string? PhysicalAddress { get; set; }
        /// <summary>Field name to DEFAULT, INHERITED or MANUAL. Null keeps the saved origins.</summary>
        public Dictionary<string, string>? FieldOrigins { get; set; }
    }
}
