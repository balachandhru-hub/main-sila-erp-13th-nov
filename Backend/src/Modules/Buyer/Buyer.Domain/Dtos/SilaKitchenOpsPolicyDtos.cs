namespace Buyer.Domain.Dtos
{
    /// <summary>Effective kitchen operations policy for a location (Location Master culinary controls).</summary>
    public class SilaKitchenOpsPolicyDto
    {
        public Guid LocationId { get; set; }
        public string LocationCode { get; set; } = string.Empty;
        public string LocationName { get; set; } = string.Empty;
        public bool AutomaticMseEnabled { get; set; }
        public decimal ShortageQtyTolerance { get; set; }
        public decimal ShortagePctTolerance { get; set; }
        public decimal? ShortageFinancialTolerance { get; set; }
        /// <summary>AND | OR</summary>
        public string ShortageThresholdLogic { get; set; } = "OR";
        public bool PhysicalCountRequiredForMse { get; set; }
        public bool PrValidationOnShortage { get; set; }
        /// <summary>Full sectioned policy document.</summary>
        public SilaKitchenOpsPolicyDocument Policy { get; set; } = SilaKitchenOpsPolicyDocument.Defaults();
        /// <summary>Which scalars came from LOCATION vs DEFAULT.</summary>
        public Dictionary<string, string> FieldSources { get; set; } = new Dictionary<string, string>();
    }

    public class SilaKitchenOpsPolicyWriteDto
    {
        public bool? AutomaticMseEnabled { get; set; }
        public decimal? ShortageQtyTolerance { get; set; }
        public decimal? ShortagePctTolerance { get; set; }
        public decimal? ShortageFinancialTolerance { get; set; }
        public string? ShortageThresholdLogic { get; set; }
        public bool? PhysicalCountRequiredForMse { get; set; }
        public bool? PrValidationOnShortage { get; set; }
        public SilaKitchenOpsPolicyDocument? Policy { get; set; }
    }

    public class SilaKitchenOpsPolicyDocument
    {
        public SilaKitchenInventoryPolicy Inventory { get; set; } = new SilaKitchenInventoryPolicy();
        public SilaKitchenConsumptionPolicy Consumption { get; set; } = new SilaKitchenConsumptionPolicy();
        public SilaKitchenShortagePolicy Shortage { get; set; } = new SilaKitchenShortagePolicy();
        public SilaKitchenRecipePolicy Recipe { get; set; } = new SilaKitchenRecipePolicy();
        public SilaKitchenEventPolicy Event { get; set; } = new SilaKitchenEventPolicy();
        public SilaKitchenAccessPolicy Access { get; set; } = new SilaKitchenAccessPolicy();
        public SilaKitchenAlertPolicy Alerts { get; set; } = new SilaKitchenAlertPolicy();

        public static SilaKitchenOpsPolicyDocument Defaults() => new SilaKitchenOpsPolicyDocument();
    }

    public class SilaKitchenInventoryPolicy
    {
        public bool InventoryTrackingEnabled { get; set; } = true;
        public string? DefaultSourceStoreLocationId { get; set; }
        public string? StorageLocationCode { get; set; }
        public string? GoodsIssueCostCenter { get; set; }
        public decimal? MinimumStock { get; set; }
        public decimal? MaximumStock { get; set; }
        public decimal? SafetyStock { get; set; }
        public decimal? ReorderPoint { get; set; }
        public bool BatchRequired { get; set; }
        public bool ExpiryRequired { get; set; }
        public string NegativeStockPolicy { get; set; } = "BLOCK";
        public string PhysicalCountFrequency { get; set; } = "RISK_BASED";
        public string InventorySourceOfTruth { get; set; } = "ERP_WHEN_INTEGRATED";
    }

    public class SilaKitchenConsumptionPolicy
    {
        public bool PosConsumptionEnabled { get; set; } = true;
        public bool EventConsumptionEnabled { get; set; } = true;
        public bool ProductionConsumptionEnabled { get; set; } = true;
        public bool StaffMealConsumptionEnabled { get; set; } = true;
        public string ConsumptionPostingPolicy { get; set; } = "THEORETICAL_THEN_RECONCILE";
        public string ReconciliationFrequency { get; set; } = "DAILY";
        public int PosSyncFreshnessMinutes { get; set; } = 120;
        public int PhysicalCountValidityHours { get; set; } = 24;
    }

    public class SilaKitchenShortagePolicy
    {
        public bool AutomaticMseEnabled { get; set; } = true;
        public decimal QuantityVarianceTolerance { get; set; } = 0.01m;
        public decimal PercentageVarianceTolerance { get; set; } = 5m;
        public decimal? FinancialVarianceTolerance { get; set; }
        public string ThresholdLogic { get; set; } = "OR";
        public string PercentageBasis { get; set; } = "TOTAL_AVAILABLE";
        public bool PhysicalCountRequired { get; set; } = true;
        public bool PrValidationEnabled { get; set; } = true;
        public bool InternalReplenishmentPriority { get; set; } = true;
        public string EmergencyReleasePolicy { get; set; } = "EXEC_CHEF_APPROVAL";
        public int EnquiryEscalationHours { get; set; } = 24;
        public int ReminderFrequencyHours { get; set; } = 8;
    }

    public class SilaKitchenRecipePolicy
    {
        public string DefaultRecipeSource { get; set; } = "APPROVED_RECIPE_MASTER";
        public bool ApprovedRecipeRequired { get; set; } = true;
        public decimal DefaultPortionTolerancePercent { get; set; } = 10m;
        public string IngredientSubstitutionPolicy { get; set; } = "APPROVAL_REQUIRED";
        public bool RecipeChangeApprovalRequired { get; set; } = true;
        public decimal? DefaultFoodCostTargetPercent { get; set; }
        public string OutletCostingPolicy { get; set; } = "INHERIT_PROPERTY";
    }

    public class SilaKitchenEventPolicy
    {
        public string? DefaultEventKitchenLocationId { get; set; }
        public string? DefaultProductionKitchenLocationId { get; set; }
        public decimal GuestVarianceTolerancePercent { get; set; } = 10m;
        public decimal ProductionBufferPercent { get; set; } = 5m;
        public decimal EventBudgetTolerancePercent { get; set; } = 5m;
        public int ProductionLeadTimeHours { get; set; } = 24;
        public int ProcurementLeadTimeDays { get; set; } = 2;
        public bool RecurringMealAutomation { get; set; } = true;
        public bool DailyClosingRequired { get; set; } = true;
    }

    public class SilaKitchenAccessPolicy
    {
        public Guid? ResponsibleChefUserId { get; set; }
        public Guid? ExecutiveChefUserId { get; set; }
        public Guid? OutletManagerUserId { get; set; }
        public Guid? InventoryControllerUserId { get; set; }
        public Guid? CostControllerUserId { get; set; }
        public Guid? ProcurementApproverUserId { get; set; }
        public List<Guid> AuthorizedUserIds { get; set; } = new List<Guid>();
        public string EscalationHierarchy { get; set; } = "CHEF>EXEC_CHEF>COST_CONTROLLER";
    }

    public class SilaKitchenAlertPolicy
    {
        public bool LowStock { get; set; } = true;
        public bool PredictedShortage { get; set; } = true;
        public bool UnexplainedShortage { get; set; } = true;
        public bool MissingPosMapping { get; set; } = true;
        public bool PendingChefJustification { get; set; } = true;
        public bool PendingExecutiveChefApproval { get; set; } = true;
        public bool ExcessiveWaste { get; set; } = true;
        public bool IngredientAlternative { get; set; } = true;
        public bool UpcomingEventShortage { get; set; } = true;
        public bool DailyClosingReminder { get; set; } = true;
    }

    public class SilaKitchenShortageEvaluateRequestDto
    {
        public Guid LocationId { get; set; }
        public Guid MaterialId { get; set; }
        public string MaterialCode { get; set; } = string.Empty;
        public string MaterialName { get; set; } = string.Empty;
        public string Uom { get; set; } = "KG";
        public string? Batch { get; set; }
        public string ReconciliationPeriod { get; set; } = string.Empty;
        public decimal OpeningStock { get; set; }
        public decimal Receipts { get; set; }
        public decimal TransfersIn { get; set; }
        public decimal TransfersOut { get; set; }
        public decimal AccountedConsumption { get; set; }
        public decimal RecordedWaste { get; set; }
        /// <summary>Null means no valid physical count — may create a count task, never unexplained MSE.</summary>
        public decimal? PhysicalStock { get; set; }
        public decimal? UnitPrice { get; set; }
        public string TriggerSource { get; set; } = "KITCHEN_MONITOR";
        public string? RelatedMaterialRequestId { get; set; }
        public string? RelatedPrId { get; set; }
        public string? EvidenceJson { get; set; }
    }

    public class SilaKitchenShortageEvaluateResultDto
    {
        public string Outcome { get; set; } = string.Empty;
        public string AlertKind { get; set; } = string.Empty;
        public decimal TotalAvailable { get; set; }
        public decimal ExpectedClosing { get; set; }
        public decimal? UnexplainedShortage { get; set; }
        public decimal? VariancePercent { get; set; }
        public decimal? VarianceValue { get; set; }
        public Guid? EnquiryId { get; set; }
        public string? EnquiryNumber { get; set; }
        public bool CreatedNewEnquiry { get; set; }
        public bool DuplicateSuppressed { get; set; }
        public string? CountTaskHint { get; set; }
        public string InformationType { get; set; } = "CALCULATED DATA";
        public string Message { get; set; } = string.Empty;
    }
}
