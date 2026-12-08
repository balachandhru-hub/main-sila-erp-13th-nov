using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using SharedKernel.Models;

namespace Buyer.Domain.Entities
{
    public class InventoryLocation : BaseModel
    {
        [Key]
        [Required]
        public Guid Id { get; set; }

        [Required]
        [ForeignKey("BuyerBusinessProfile")]
        public Guid BuyerId { get; set; }

        public BuyerBusinessProfile BuyerBusinessProfile { get; set; } = null!;

        public Guid PropertyId { get; set; }

        [Required]
        public string LocationCode { get; set; } = string.Empty;

        [Required]
        public string LocationName { get; set; } = string.Empty;

        [Required]
        public string LocationType { get; set; } = string.Empty;

        public Guid? OutletId { get; set; }

        public string? StoreCategory { get; set; }

        public string? StorageLocationCode { get; set; }

        public bool TransferEnabled { get; set; }

        public bool SalesEnabled { get; set; }

        // SILA ME release 2
        public Guid? ParentLocationId { get; set; }

        public string? GlAccount { get; set; }

        public string? CostCenter { get; set; }

        public string? ProfitCenter { get; set; }

        // SILA ME parity release
        public string? Description { get; set; }

        /// <summary>The location holds stock. Null (rows before the parity release) means enabled.</summary>
        public bool? InventoryEnabled { get; set; }

        /// <summary>Recipe / POS consumption is posted here. Null (rows before the parity release) means enabled.</summary>
        public bool? ConsumptionEnabled { get; set; }

        // Location Master 2.0 - general information (all optional; rows saved before it keep working unchanged)
        [MaxLength(40)]
        public string? ShortName { get; set; }

        [MaxLength(60)]
        public string? LocationCategory { get; set; }

        [MaxLength(60)]
        public string? BusinessUnit { get; set; }

        [MaxLength(120)]
        public string? LocationManager { get; set; }

        [MaxLength(120)]
        public string? ContactPerson { get; set; }

        [MaxLength(200)]
        public string? ContactDetails { get; set; }

        [MaxLength(300)]
        public string? Address { get; set; }

        /// <summary>IANA or Windows time zone id of the location, e.g. Asia/Dubai.</summary>
        [MaxLength(60)]
        public string? TimeZone { get; set; }

        [MaxLength(60)]
        public string? OperatingCalendar { get; set; }

        /// <summary>HH:mm, 24 hour clock, in the location time zone.</summary>
        [MaxLength(5)]
        public string? OpeningTime { get; set; }

        [MaxLength(5)]
        public string? ClosingTime { get; set; }

        public DateTime? EffectiveFrom { get; set; }

        public DateTime? EffectiveTo { get; set; }

        // Location Master 2.0 - capabilities. Null means "not decided here": the effective value is inherited from the
        // parent location, otherwise derived from the legacy flags by SilaLocationConfiguration.
        public bool? ReceivingEnabled { get; set; }

        public bool? ProcurementEnabled { get; set; }

        public bool? GoodsIssueEnabled { get; set; }

        public bool? RecipeEnabled { get; set; }

        public bool? MenuEngineeringEnabled { get; set; }

        public bool? ProductionEnabled { get; set; }

        public bool? PosEnabled { get; set; }

        public bool? WasteManagementEnabled { get; set; }

        public bool? AiIntelligenceEnabled { get; set; }

        // Location Master 2.0 - organization assignment beyond company code / plant / storage location / cost and profit center
        [MaxLength(20)]
        public string? PurchasingOrganization { get; set; }

        [MaxLength(20)]
        public string? PurchasingGroup { get; set; }

        [MaxLength(60)]
        public string? Department { get; set; }

        [MaxLength(20)]
        public string? ControllingArea { get; set; }

        [MaxLength(20)]
        public string? ValuationArea { get; set; }

        [MaxLength(3)]
        public string? DefaultCurrency { get; set; }

        // Location Master 2.1 - location type template, User Master references and field origins (all optional)
        [MaxLength(40)]
        public string? LocationTypeCode { get; set; }

        public Guid? ManagerUserId { get; set; }

        [MaxLength(20)]
        public string? ManagerUserType { get; set; }

        public Guid? ContactUserId { get; set; }

        [MaxLength(20)]
        public string? ContactUserType { get; set; }

        /// <summary>The postal or delivery address, kept apart from the generated organizational <see cref="Address"/>.</summary>
        [MaxLength(300)]
        public string? PhysicalAddress { get; set; }

        /// <summary>JSON map of field to origin: DEFAULT, INHERITED or MANUAL.</summary>
        [MaxLength(1000)]
        public string? FieldOrigins { get; set; }

        /// <summary>Kitchen operations policy document (inventory/consumption/shortage/recipe/event/alerts/users).</summary>
        public string? KitchenOpsPolicyJson { get; set; }

        /// <summary>When true, unexplained shortages create Material Shortage Enquiries automatically.</summary>
        public bool? AutomaticMseEnabled { get; set; }

        public decimal? ShortageQtyTolerance { get; set; }

        public decimal? ShortagePctTolerance { get; set; }

        public decimal? ShortageFinancialTolerance { get; set; }

        /// <summary>AND | OR — how quantity and percentage tolerances combine.</summary>
        [MaxLength(10)]
        public string? ShortageThresholdLogic { get; set; }

        public bool? PhysicalCountRequiredForMse { get; set; }

        public bool? PrValidationOnShortage { get; set; }
    }
}
