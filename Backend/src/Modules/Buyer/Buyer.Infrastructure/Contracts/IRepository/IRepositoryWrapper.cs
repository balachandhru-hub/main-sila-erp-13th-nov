namespace Buyer.Infrastructure.Contracts.IRepository
{
    /// <summary>
    /// Repository Wrapper class holding every instance of repository.
    /// </summary>
    public interface IRepositoryWrapper
    {
        IBuyerBusinessProfileRepository BuyerBusinessProfile { get; }
        IBuyerBankAccountRepository BuyerBankAccount { get; }
        IBuyerDeliveryLocationRepository BuyerDeliveryLocation { get; }
        IBuyerRegistrationRepository BuyerRegistration { get; }
        IBuyerCategoryRepository BuyerCategory { get; }
        IItemBuyerMasterRepository ItemBuyerMaster { get; }
        IBulkInsertHelper BulkInsertHelper { get; }
        
        IAssetRepository Asset { get; }
        IBuyerDepartmentRepository BuyerDepartment{get;}
        IBuyerCostCenterRepository BuyerCostCenter{get;}

        IRFQRepository RFQ { get; }
        IRFQAttachmentMappingRepository RFQAttachmentMapping { get; }
        IRFQQuestionRepository RFQQuestion { get; }

        IRFQQuestionOptionRepository RFQQuestionOption { get; }
        IRFQItemRepository RFQItem { get; }

        IRFQItemAttachmentMappingRepository RFQItemAttachmentMapping { get; }
        IRFQSupplierMappingRepository RFQSupplierMapping { get; }
        IRFQOrganizationUserMappingRepository RFQOrganizationUserMapping { get; }

        ISupplierVerificationRequestRepository SupplierVerificationRequest { get; }
        IBuyerSupplierMappingRepository BuyerSupplierMapping { get; }
        IVerificationTemplateRepository VerificationTemplate{get;}
        IVerificationTemplateQuestionRepository VerificationTemplateQuestion {get;}
        IVerificationTemplateQuestionOptionRepository VerificationTemplateQuestionOptionRepository{get;}
        IDefaultVerificationTemplateQuestionRepository DefaultVerificationTemplateQuestionRepository{get;}
        IDefaultVerificationTemplateRepository DefaultVerificationTemplateRepository {get;}
        IRFQQuestionAttachmentMappingRepository RFQQuestionAttachmentMapping {get;}
        IRFQBlockchainRecordRepository RFQBlockchainRecord {get;}
        IExternalSupplierRepository ExternalSupplier {get;}
        IRFQExternalSupplierRepository RFQExternalSupplier {get;}
        IMessageThreadRepository MessageThread {get;}
        IMessageRepository Message {get;}
        IMessageAttachmentRepository MessageAttachment {get;}
        IPredefinedMaterialRepository PredefinedMaterial {get;}
        IApprovalFlowUserMappingRepository ApprovalFlowUserMapping {get;}
        IApprovalFlowPredefinedMaterialMappingRepository ApprovalFlowPredefinedMaterialMapping {get;}
        IPredefinedMaterialApprovalFlowUserMappingRepository PredefinedMaterialApprovalFlowUserMapping {get;}
        IMasterApprovalFlowRepository MasterApprovalFlow {get;}
        IExcelMaterialMasterRepository ExcelMaterialMaster {get;}
        IRFQAwardRepository RFQAward { get; }
        IRFQAwardItemRepository RFQAwardItem { get; }
        IPredefinedContractRepository PredefinedContract { get; }
        IPredefinedContractAttachmentRepository PredefinedContractAttachment { get; }
        IPredefinedContractApprovalFlowRepository PredefinedContractApprovalFlow { get; }
        IPredefinedContractApprovalUserMappingRepository PredefinedContractApprovalUserMapping { get; }
        IContractTemplateRepository ContractTemplate { get; }
        IContractDetailsRepository ContractDetails { get; }
        IContractAttachmentRepository ContractAttachment { get; }
        IWeeklyBucketRepository WeeklyBucket { get; }
        IWeeklyBucketItemRepository WeeklyBucketItem { get; }
        IWeeklyBucketRecommendationRepository WeeklyBucketRecommendation { get; }
        IWeeklyBucketApprovalFlowRepository WeeklyBucketApprovalFlow { get; }
        IWeeklyBucketApprovalUserMappingRepository WeeklyBucketApprovalUserMapping { get; }
        IWeeklyBucketAuditRepository WeeklyBucketAudit { get; }
        IBuyerPropertyRepository BuyerProperty { get; }
        ICatalogMaterialMappingRepository CatalogMaterialMapping { get; }
        IPersonalWishlistRepository PersonalWishlist { get; }
        IPersonalWishlistItemRepository PersonalWishlistItem { get; }
        IBuyerOutletRepository BuyerOutlet { get; }
        IBuyerOutletUserMappingRepository BuyerOutletUserMapping { get; }
        IErpIntegrationRepository ErpIntegration { get; }
        IPurchaseDocumentIntegrationRepository PurchaseDocumentIntegration { get; }
        IPurchaseOrderRepository PurchaseOrder { get; }
        IPurchaseOrderItemRepository PurchaseOrderItem { get; }
        IApiIntegrationConfigurationRepository ApiIntegrationConfiguration { get; }
        IApiFieldMappingRepository ApiFieldMapping { get; }
        IApiIntegrationExecutionRepository ApiIntegrationExecution { get; }
        IIntegrationSchemaSnapshotRepository IntegrationSchemaSnapshot { get; }
        IMaterialUomConversionRepository MaterialUomConversion { get; }
        IInventoryLocationRepository InventoryLocation { get; }
        IInventoryLocationUserMappingRepository InventoryLocationUserMapping { get; }
        IInventoryLocationMaterialRepository InventoryLocationMaterial { get; }
        IInventoryBalanceRepository InventoryBalance { get; }
        IInventoryTransactionRepository InventoryTransaction { get; }
        IInventoryErpPostingRepository InventoryErpPosting { get; }
        IInternalTransferOrderRepository InternalTransferOrder { get; }
        IInternalTransferOrderItemRepository InternalTransferOrderItem { get; }
        IInventoryWorkflowEventRepository InventoryWorkflowEvent { get; }
        IGoodsIssueRepository GoodsIssue { get; }
        IGoodsIssueItemRepository GoodsIssueItem { get; }
        IStockAdjustmentRepository StockAdjustment { get; }
        IStockAdjustmentItemRepository StockAdjustmentItem { get; }
        IStockCountRepository StockCount { get; }
        IStockCountItemRepository StockCountItem { get; }
        IStockShortageEnquiryRepository StockShortageEnquiry { get; }
        IInventoryAlertRepository InventoryAlert { get; }
        IRecipeRepository Recipe { get; }
        IRecipeIngredientRepository RecipeIngredient { get; }
        IRecipeOutletPriceRepository RecipeOutletPrice { get; }
        IMaterialOutletPriceRepository MaterialOutletPrice { get; }
        IPosSalesBatchRepository PosSalesBatch { get; }
        IPosSalesTransactionRepository PosSalesTransaction { get; }
        IGoodsReceiptRepository GoodsReceipt { get; }
        IGoodsReceiptItemRepository GoodsReceiptItem { get; }
        IInvoiceRepository Invoice { get; }
        IRecipeFamilyRepository RecipeFamily { get; }
        IRecipeCategoryRepository RecipeCategory { get; }
        IGoodsIssueCostCenterRepository GoodsIssueCostCenter { get; }
        ISilaApprovalStepRepository SilaApprovalStep { get; }
        IPosSourceRepository PosSource { get; }
        IPosOutletMappingRepository PosOutletMapping { get; }
        IPosItemMappingRepository PosItemMapping { get; }
        IMaterialPriceChangeRepository MaterialPriceChange { get; }
        IInternalPurchaseRequestRepository InternalPurchaseRequest { get; }
        IQuickTransferPolicyRepository QuickTransferPolicy { get; }
        IPhysicalInventoryRequestRepository PhysicalInventoryRequest { get; }
        ILocationMaterialThresholdRepository LocationMaterialThreshold { get; }
        ISilaSupplierRepository SilaSupplier { get; }
        ICompanyCodeMasterRepository CompanyCodeMaster { get; }
        ISilaPlantRepository SilaPlant { get; }
        ISilaLocationLookupRepository SilaLocationLookup { get; }
        IInvoiceExtractionRepository InvoiceExtraction { get; }
        ISilaOcrConfigurationRepository SilaOcrConfiguration { get; }
        IRecipeSubstitutionProposalRepository RecipeSubstitutionProposal { get; }
        IApprovedIngredientSubstitutionRepository ApprovedIngredientSubstitution { get; }
        IIngredientSwapRecordRepository IngredientSwapRecord { get; }
        ILocationIngredientSwapSettingsRepository LocationIngredientSwapSettings { get; }
        IStockCountPhotoRepository StockCountPhoto { get; }
        IInventoryEvidenceRepository InventoryEvidence { get; }
        ISilaUserPreferenceRepository SilaUserPreference { get; }
        ISilaDocumentSequenceRepository SilaDocumentSequence { get; }
        IInvoiceItemRepository InvoiceItem { get; }
        ICreditMemoRepository CreditMemo { get; }
        ICreditMemoItemRepository CreditMemoItem { get; }
        IOperationalTaskRepository OperationalTask { get; }
        IOperationalAlertRepository OperationalAlert { get; }
        IMenuItemRepository MenuItem { get; }
        IMenuPlanRepository MenuPlan { get; }
        IMenuPlanLineRepository MenuPlanLine { get; }
        IMenuPosMappingRepository MenuPosMapping { get; }
        IPmsDemandSnapshotRepository PmsDemandSnapshot { get; }
        IMenuEngineeringSettingsRepository MenuEngineeringSettings { get; }
        IRecipeLegacyBatchRepository RecipeLegacyBatch { get; }
        IRecipeLegacyRecipeRepository RecipeLegacyRecipe { get; }
        IRecipeLegacyMaterialMapRepository RecipeLegacyMaterialMap { get; }
        IRecipeLegacyImageRepository RecipeLegacyImage { get; }
        ISilaUserPurchasingProfileRepository SilaUserPurchasingProfile { get; }
        ISilaUserPoFlexConfigRepository SilaUserPoFlexConfig { get; }
        ISilaUserPoFlexParamRepository SilaUserPoFlexParam { get; }
        ISilaUserPoFlexConditionRepository SilaUserPoFlexCondition { get; }
        ISilaVoicePoSessionRepository SilaVoicePoSession { get; }
        ISilaVoicePoTurnRepository SilaVoicePoTurn { get; }
        ISilaCulinaryAiConfigurationRepository SilaCulinaryAiConfiguration { get; }
        ISilaCulinaryRecipeDraftRepository SilaCulinaryRecipeDraft { get; }
        ISilaCulinaryRecipeRevisionRepository SilaCulinaryRecipeRevision { get; }
        ISilaCulinaryAiUsageLogRepository SilaCulinaryAiUsageLog { get; }
        ISilaCulinaryMaterialMappingRepository SilaCulinaryMaterialMapping { get; }
        ISilaCulinaryMaterialMappingHistoryRepository SilaCulinaryMaterialMappingHistory { get; }
        ISilaCulinaryMaterialAliasRepository SilaCulinaryMaterialAlias { get; }
        ISilaCulinaryMaterialFeedbackRepository SilaCulinaryMaterialFeedback { get; }
        ISilaCulinaryMaterialIndexStateRepository SilaCulinaryMaterialIndexState { get; }
        ISilaCulinaryMaterialRequestRepository SilaCulinaryMaterialRequest { get; }
        ISilaCulinaryMaterialRequestLinkRepository SilaCulinaryMaterialRequestLink { get; }
        ISilaCulinaryMaterialRequestHistoryRepository SilaCulinaryMaterialRequestHistory { get; }
        ISilaCulinaryCostingSnapshotRepository SilaCulinaryCostingSnapshot { get; }
        ISilaCulinaryRecipeLifecycleRepository SilaCulinaryRecipeLifecycle { get; }
        ISilaCulinaryEventRepository SilaCulinaryEvent { get; }
        ISilaCulinaryEventSessionRepository SilaCulinaryEventSession { get; }
        ISilaCulinaryEventTemplateRepository SilaCulinaryEventTemplate { get; }
        ISilaCulinaryMenuRepository SilaCulinaryMenu { get; }
        ISilaCulinaryMenuLineRepository SilaCulinaryMenuLine { get; }
        ISilaCulinaryEventRevisionRepository SilaCulinaryEventRevision { get; }
        ISilaCulinaryMrpRunRepository SilaCulinaryMrpRun { get; }
        ISilaCulinaryMrpLineRepository SilaCulinaryMrpLine { get; }
        ISilaCulinaryMrpExceptionRepository SilaCulinaryMrpException { get; }
        ISilaCulinaryMrpScenarioRepository SilaCulinaryMrpScenario { get; }
        ISilaCulinaryMrpSnapshotRepository SilaCulinaryMrpSnapshot { get; }
        ISilaCulinaryProcurementPlanRepository SilaCulinaryProcurementPlan { get; }
        ISilaCulinaryProcurementLineRepository SilaCulinaryProcurementLine { get; }
        ISilaCulinaryStockReservationRepository SilaCulinaryStockReservation { get; }
        ISilaCulinaryProcurementAllocationRepository SilaCulinaryProcurementAllocation { get; }
        ISilaCulinaryProcurementExceptionRepository SilaCulinaryProcurementException { get; }
        ISilaCulinaryProcurementScenarioRepository SilaCulinaryProcurementScenario { get; }
        ISilaCulinaryFinancialConfigRepository SilaCulinaryFinancialConfig { get; }
        ISilaCulinaryEventFinancialPlanRepository SilaCulinaryEventFinancialPlan { get; }
        ISilaCulinaryEventRevenueLineRepository SilaCulinaryEventRevenueLine { get; }
        ISilaCulinaryEventExpenseLineRepository SilaCulinaryEventExpenseLine { get; }
        ISilaCulinaryFinancialExceptionRepository SilaCulinaryFinancialException { get; }
        ISilaCulinaryFinancialScenarioRepository SilaCulinaryFinancialScenario { get; }
        ISilaCulinaryAnalyticsConfigRepository SilaCulinaryAnalyticsConfig { get; }
        ISilaCulinarySimulationRepository SilaCulinarySimulation { get; }
        ISilaCulinaryOptimizationJobRepository SilaCulinaryOptimizationJob { get; }
        ISilaCulinaryRecommendationRepository SilaCulinaryRecommendation { get; }
        ISilaCulinaryWasteRecordRepository SilaCulinaryWasteRecord { get; }
        ISilaCulinaryAnalyticsAuditRepository SilaCulinaryAnalyticsAudit { get; }
        ISilaCulinaryKitchenRepository SilaCulinaryKitchen { get; }
        ISilaCulinaryWorkstationRepository SilaCulinaryWorkstation { get; }
        ISilaCulinaryEquipmentRepository SilaCulinaryEquipment { get; }
        ISilaCulinaryStaffAssignmentRepository SilaCulinaryStaffAssignment { get; }
        ISilaCulinaryProductionDemandRepository SilaCulinaryProductionDemand { get; }
        ISilaCulinaryProductionPlanRepository SilaCulinaryProductionPlan { get; }
        ISilaCulinaryProductionPlanLineRepository SilaCulinaryProductionPlanLine { get; }
        ISilaCulinaryProductionPlanVersionRepository SilaCulinaryProductionPlanVersion { get; }
        ISilaCulinaryProductionOrderRepository SilaCulinaryProductionOrder { get; }
        ISilaCulinaryProductionOrderIngredientRepository SilaCulinaryProductionOrderIngredient { get; }
        ISilaCulinaryProductionBatchRepository SilaCulinaryProductionBatch { get; }
        ISilaCulinaryProductionTaskRepository SilaCulinaryProductionTask { get; }
        ISilaCulinaryProductionPickingLineRepository SilaCulinaryProductionPickingLine { get; }
        ISilaCulinaryProductionMaterialIssueRefRepository SilaCulinaryProductionMaterialIssueRef { get; }
        ISilaCulinaryProductionQualityCheckpointRepository SilaCulinaryProductionQualityCheckpoint { get; }
        ISilaCulinaryProductionQualityResultRepository SilaCulinaryProductionQualityResult { get; }
        ISilaCulinaryProductionExceptionRepository SilaCulinaryProductionException { get; }
        ISilaCulinaryProductionDispatchRepository SilaCulinaryProductionDispatch { get; }
        ISilaCulinaryProductionAuditRepository SilaCulinaryProductionAudit { get; }
        ISilaCulinaryReconciliationConfigRepository SilaCulinaryReconciliationConfig { get; }
        ISilaCulinaryProductionConsumptionRepository SilaCulinaryProductionConsumption { get; }
        ISilaCulinaryAdditionalMaterialRequestRepository SilaCulinaryAdditionalMaterialRequest { get; }
        ISilaCulinaryMaterialReturnRepository SilaCulinaryMaterialReturn { get; }
        ISilaCulinaryMaterialIssueReversalRepository SilaCulinaryMaterialIssueReversal { get; }
        ISilaCulinaryWasteEventRepository SilaCulinaryWasteEvent { get; }
        ISilaCulinaryFoodLeftoverRepository SilaCulinaryFoodLeftover { get; }
        ISilaCulinaryWasteDisposalRepository SilaCulinaryWasteDisposal { get; }
        ISilaCulinaryProductionOutputConfirmationRepository SilaCulinaryProductionOutputConfirmation { get; }
        ISilaCulinaryPortionSampleRepository SilaCulinaryPortionSample { get; }
        ISilaCulinaryProductionReconciliationRepository SilaCulinaryProductionReconciliation { get; }
        ISilaCulinaryProductionReconciliationLineRepository SilaCulinaryProductionReconciliationLine { get; }
        ISilaCulinaryLaborAllocationRepository SilaCulinaryLaborAllocation { get; }
        ISilaCulinaryCentralKitchenAllocationRepository SilaCulinaryCentralKitchenAllocation { get; }
        ISilaCulinaryBuffetReconciliationRepository SilaCulinaryBuffetReconciliation { get; }
        ISilaCulinaryEventClosureRepository SilaCulinaryEventClosure { get; }
        ISilaCulinaryErpReconciliationRefRepository SilaCulinaryErpReconciliationRef { get; }
        ISilaCulinaryHistoricalLearningSnapshotRepository SilaCulinaryHistoricalLearningSnapshot { get; }
        ISilaCulinaryReconciliationAuditRepository SilaCulinaryReconciliationAudit { get; }
        bool Save();
        Task<bool> SaveAsync();
    }
}