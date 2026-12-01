namespace Buyer.Domain.Dtos
{
    public class SilaSwapIngredientLineDto
    {
        public Guid? IngredientId { get; set; }
        public Guid? MaterialId { get; set; }
        public Guid? SubRecipeId { get; set; }
        public string ItemCode { get; set; } = string.Empty;
        public string ItemName { get; set; } = string.Empty;
        public string? MaterialGroup { get; set; }
        public decimal Quantity { get; set; }
        public string Uom { get; set; } = string.Empty;
        public decimal? UnitCost { get; set; }
        public decimal? ExtendedCost { get; set; }
        public string? Currency { get; set; }
        public decimal? AvailableStock { get; set; }
        public bool HasApprovedSubstitute { get; set; }
        public bool IsSubRecipe { get; set; }
    }

    public class SilaSwapRecommendationDto
    {
        public Guid MaterialId { get; set; }
        public string MaterialCode { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public string? MaterialGroup { get; set; }
        public string? Brand { get; set; }
        public string BaseUom { get; set; } = string.Empty;
        public decimal? UnitCost { get; set; }
        public string? Currency { get; set; }
        public decimal AvailableStock { get; set; }
        public decimal SuggestedQuantity { get; set; }
        public string SuggestedUom { get; set; } = string.Empty;
        public decimal? LineCost { get; set; }
        public decimal? CostDelta { get; set; }
        public bool IsApprovedSubstitute { get; set; }
        public decimal? ApprovedRatio { get; set; }
        public string? RecommendationReason { get; set; }
        public string? CulinaryEvidence { get; set; }
        public string AllergenValidation { get; set; } = "UNKNOWN";
        public string DietaryValidation { get; set; } = "UNKNOWN";
        public bool ApprovalRequired { get; set; } = true;
        public string? Mode { get; set; }
        public List<string> DataLimitations { get; set; } = new();
    }

    public class SilaSwapPreviewRequestDto
    {
        public Guid RecipeId { get; set; }
        public Guid OriginalMaterialId { get; set; }
        public Guid ReplacementMaterialId { get; set; }
        public decimal? ReplacementQuantity { get; set; }
        public string? ReplacementUom { get; set; }
        public Guid? LocationId { get; set; }
        public Guid? PropertyId { get; set; }
        /// <summary>TEMPORARY | LOCATION | PERMANENT</summary>
        public string Scope { get; set; } = "PERMANENT";
        public bool SubmitForApproval { get; set; } = true;
        public string? Reason { get; set; }
        public string? RecommendationMode { get; set; }
        public bool FromAiRecommendation { get; set; }
        public Guid? RuleId { get; set; }
        public Guid? ProposalId { get; set; }
        public DateTime? EffectiveFrom { get; set; }
        public DateTime? EffectiveTo { get; set; }
    }

    public class SilaSwapPreviewDto
    {
        public Guid RecipeId { get; set; }
        public string RecipeCode { get; set; } = string.Empty;
        public string RecipeName { get; set; } = string.Empty;
        public string RecipeStatus { get; set; } = string.Empty;
        public int ActiveVersion { get; set; }
        public int LatestVersion { get; set; }
        public string? Currency { get; set; }
        public SilaSwapIngredientLineDto Current { get; set; } = new();
        public SilaSwapRecommendationDto Replacement { get; set; } = new();
        public decimal RecipeCostBefore { get; set; }
        public decimal RecipeCostAfter { get; set; }
        public decimal CostDelta { get; set; }
        public decimal? SavingPerPortion { get; set; }
        public decimal? CostChangePercent { get; set; }
        public decimal ServingQty { get; set; }
        public bool ConversionConfirmed { get; set; }
        public bool ManualQuantityRequired { get; set; }
        public bool StockSufficient { get; set; }
        public bool ApprovalRequired { get; set; }
        public string Scope { get; set; } = "PERMANENT";
        public List<string> ValidationMessages { get; set; } = new();
        public List<string> BlockingIssues { get; set; } = new();
        public string? PriceSource { get; set; }
        public string? PosCode { get; set; }
        public bool PosMappingPreserved { get; set; } = true;
    }

    public class SilaSwapApplyResultDto
    {
        public Guid SwapId { get; set; }
        public string SwapNumber { get; set; } = string.Empty;
        public Guid RecipeId { get; set; }
        public string RecipeCode { get; set; } = string.Empty;
        public int? RevisedRecipeVersion { get; set; }
        public string Status { get; set; } = string.Empty;
        public string Scope { get; set; } = string.Empty;
        public bool SubmittedForApproval { get; set; }
        public SilaSwapPreviewDto Preview { get; set; } = new();
    }

    public class SilaSwapRecommendRequestDto
    {
        public Guid RecipeId { get; set; }
        public Guid OriginalMaterialId { get; set; }
        public Guid? LocationId { get; set; }
        public Guid? PropertyId { get; set; }
        /// <summary>BEST_OVERALL | LOWEST_COST | AVAILABLE_IN_STORE | SAME_BRAND | ALTERNATIVE_BRAND | APPROVED_SUBSTITUTE | REDUCE_WASTE | NUTRITIONAL | DIETARY</summary>
        public string Mode { get; set; } = "BEST_OVERALL";
        public int Limit { get; set; } = 5;
    }

    public class SilaBulkSwapRequestDto
    {
        public Guid OriginalMaterialId { get; set; }
        public Guid ReplacementMaterialId { get; set; }
        public decimal? ReplacementRatio { get; set; }
        public string? ReplacementUom { get; set; }
        public Guid? PropertyId { get; set; }
        public Guid? LocationId { get; set; }
        public string? RecipeCategory { get; set; }
        public List<Guid>? RecipeIds { get; set; }
        public string Scope { get; set; } = "PERMANENT";
        public bool SubmitForApproval { get; set; } = true;
        public string? Reason { get; set; }
        public bool SimulateOnly { get; set; }
    }

    public class SilaBulkSwapRecipeImpactDto
    {
        public Guid RecipeId { get; set; }
        public string RecipeCode { get; set; } = string.Empty;
        public string RecipeName { get; set; } = string.Empty;
        public decimal CurrentQuantity { get; set; }
        public string CurrentUom { get; set; } = string.Empty;
        public decimal ProposedQuantity { get; set; }
        public string ProposedUom { get; set; } = string.Empty;
        public decimal CurrentPortionCost { get; set; }
        public decimal RevisedPortionCost { get; set; }
        public decimal CostVariance { get; set; }
        public bool ViaSubRecipe { get; set; }
        public Guid? SharedSubRecipeId { get; set; }
        public string? SharedSubRecipeCode { get; set; }
        public bool Eligible { get; set; }
        public string ValidationStatus { get; set; } = "OK";
        public List<string> Issues { get; set; } = new();
        public int AffectedMenuCount { get; set; }
    }

    public class SilaBulkSwapPreviewDto
    {
        public Guid OriginalMaterialId { get; set; }
        public Guid ReplacementMaterialId { get; set; }
        public int AffectedRecipeCount { get; set; }
        public int EligibleCount { get; set; }
        public int SharedSubRecipeCount { get; set; }
        public decimal TotalCostVariance { get; set; }
        public List<SilaBulkSwapRecipeImpactDto> Recipes { get; set; } = new();
    }

    public class SilaBulkSwapApplyResultDto
    {
        public Guid BulkBatchId { get; set; }
        public int Applied { get; set; }
        public int Skipped { get; set; }
        public int SubmittedForApproval { get; set; }
        public List<SilaSwapApplyResultDto> Results { get; set; } = new();
        public List<string> Messages { get; set; } = new();
    }

    public class SilaApprovedSubstitutionDto
    {
        public Guid Id { get; set; }
        public Guid OriginalMaterialId { get; set; }
        public string? OriginalCode { get; set; }
        public string? OriginalName { get; set; }
        public Guid ReplacementMaterialId { get; set; }
        public string? ReplacementCode { get; set; }
        public string? ReplacementName { get; set; }
        public decimal Ratio { get; set; }
        public string? ApplicableUom { get; set; }
        public Guid? RecipeId { get; set; }
        public string? RecipeCategory { get; set; }
        public string? CookingMethod { get; set; }
        public Guid? PropertyId { get; set; }
        public Guid? LocationId { get; set; }
        public string AllergenValidation { get; set; } = "UNKNOWN";
        public string DietaryValidation { get; set; } = "UNKNOWN";
        public DateTime? EffectiveFrom { get; set; }
        public DateTime? EffectiveTo { get; set; }
        public string ApprovalStatus { get; set; } = "APPROVED";
        public string? Notes { get; set; }
    }

    public class SilaApprovedSubstitutionWriteDto
    {
        public Guid OriginalMaterialId { get; set; }
        public Guid ReplacementMaterialId { get; set; }
        public decimal Ratio { get; set; } = 1m;
        public string? ApplicableUom { get; set; }
        public Guid? RecipeId { get; set; }
        public string? RecipeCategory { get; set; }
        public string? CookingMethod { get; set; }
        public Guid? PropertyId { get; set; }
        public Guid? LocationId { get; set; }
        public string AllergenValidation { get; set; } = "UNKNOWN";
        public string DietaryValidation { get; set; } = "UNKNOWN";
        public DateTime? EffectiveFrom { get; set; }
        public DateTime? EffectiveTo { get; set; }
        public string ApprovalStatus { get; set; } = "APPROVED";
        public string? Notes { get; set; }
    }

    public class SilaSwapHistoryItemDto
    {
        public Guid Id { get; set; }
        public string SwapNumber { get; set; } = string.Empty;
        public Guid RecipeId { get; set; }
        public string RecipeCode { get; set; } = string.Empty;
        public string RecipeName { get; set; } = string.Empty;
        public int? OriginalRecipeVersion { get; set; }
        public int? RevisedRecipeVersion { get; set; }
        public string OriginalCode { get; set; } = string.Empty;
        public string OriginalName { get; set; } = string.Empty;
        public string ReplacementCode { get; set; } = string.Empty;
        public string ReplacementName { get; set; } = string.Empty;
        public decimal OriginalQuantity { get; set; }
        public string OriginalUom { get; set; } = string.Empty;
        public decimal ReplacementQuantity { get; set; }
        public string ReplacementUom { get; set; } = string.Empty;
        public string Scope { get; set; } = string.Empty;
        public string? PropertyName { get; set; }
        public string? LocationName { get; set; }
        public string? Reason { get; set; }
        public decimal? EstimatedCostImpact { get; set; }
        public string Status { get; set; } = string.Empty;
        public bool FromAiRecommendation { get; set; }
        public DateTime? DateCreated { get; set; }
        public DateTime? EffectiveFrom { get; set; }
        public DateTime? EffectiveTo { get; set; }
    }

    public class SilaIngredientIntelligenceDto
    {
        public int MaterialsBelowMinimum { get; set; }
        public int OutOfStockMaterials { get; set; }
        public int PredictedShortages { get; set; }
        public int AffectedUniqueRecipes { get; set; }
        public int AvailableAlternatives { get; set; }
        public int PendingUserConfirmations { get; set; }
        public int PendingRecipeApprovals { get; set; }
        public int ActiveTemporarySubstitutions { get; set; }
        public int OriginalIngredientsRestored { get; set; }
        public decimal EstimatedSavings { get; set; }
        public decimal ValidatedRealizedSavings { get; set; }
        public List<SilaSubstitutionListItemDto> OpenProposals { get; set; } = new();
        public List<SilaSwapHistoryItemDto> RecentSwaps { get; set; } = new();
    }

    public class SilaLocationSwapSettingsDto
    {
        public Guid Id { get; set; }
        public Guid? LocationId { get; set; }
        public bool AiIngredientSwapEnabled { get; set; }
        public bool TemporarySubstitutionEnabled { get; set; }
        public bool LocationSpecificSwapEnabled { get; set; }
        public bool PermanentSwapEnabled { get; set; }
        public bool ApprovedSubstitutesOnly { get; set; }
        public bool RecipeApprovalRequired { get; set; }
        public string DefaultReplacementScope { get; set; } = "TEMPORARY";
        public bool LowStockAlerts { get; set; }
        public bool ZeroStockAlerts { get; set; }
        public bool PredictedShortageAlerts { get; set; }
        public bool IngredientSwapRecommendations { get; set; }
        public bool ConsolidatedStockAlerts { get; set; }
        public int NotificationFrequencyMinutes { get; set; }
        public string? ResponsibleRoles { get; set; }
        public string? EscalationRules { get; set; }
    }
}
