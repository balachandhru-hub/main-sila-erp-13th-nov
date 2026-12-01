using Buyer.Infrastructure.DbContext;
using Microsoft.Extensions.Configuration;
using SharedKernel.LoggerServices;
using Buyer.Infrastructure.Contracts.IServices;
using Buyer.Infrastructure.Contracts.IRepository;


namespace Buyer.Infrastructure.Repository
{
    public class RepositoryWrapper : IRepositoryWrapper
    {
        private readonly RepositoryContext _context;
        private readonly IUserIdentityService _userIdentityService;
        private readonly ILoggerManager _logger;
        private readonly IConfiguration _configuration;
        private readonly string _dbConnectionString;
        private IRecipeFamilyRepository? _recipeFamily;
        private IRecipeCategoryRepository? _recipeCategory;
        private IGoodsIssueCostCenterRepository? _goodsIssueCostCenter;
        private ISilaApprovalStepRepository? _silaApprovalStep;
        private IPosSourceRepository? _posSource;
        private IPosOutletMappingRepository? _posOutletMapping;
        private IPosItemMappingRepository? _posItemMapping;
        private IMaterialPriceChangeRepository? _materialPriceChange;
        private IInternalPurchaseRequestRepository? _internalPurchaseRequest;
        private IQuickTransferPolicyRepository? _quickTransferPolicy;
        private IPhysicalInventoryRequestRepository? _physicalInventoryRequest;
        private ILocationMaterialThresholdRepository? _locationMaterialThreshold;
        private ISilaSupplierRepository? _silaSupplier;
        private ICompanyCodeMasterRepository? _companyCodeMaster;
        private ISilaPlantRepository? _silaPlant;
        private ISilaLocationLookupRepository? _silaLocationLookup;
        private IInvoiceExtractionRepository? _invoiceExtraction;
        private ISilaOcrConfigurationRepository? _silaOcrConfiguration;
        private IRecipeSubstitutionProposalRepository? _recipeSubstitutionProposal;
        private IApprovedIngredientSubstitutionRepository? _approvedIngredientSubstitution;
        private IIngredientSwapRecordRepository? _ingredientSwapRecord;
        private ILocationIngredientSwapSettingsRepository? _locationIngredientSwapSettings;
        private IStockCountPhotoRepository? _stockCountPhoto;
        private IInventoryEvidenceRepository? _inventoryEvidence;
        private ISilaUserPreferenceRepository? _silaUserPreference;
        private ISilaDocumentSequenceRepository? _silaDocumentSequence;
        private IMaterialUomConversionRepository? _materialUomConversion;
        private IInventoryLocationRepository? _inventoryLocation;
        private IInventoryLocationUserMappingRepository? _inventoryLocationUserMapping;
        private IInventoryLocationMaterialRepository? _inventoryLocationMaterial;
        private IInventoryBalanceRepository? _inventoryBalance;
        private IInventoryTransactionRepository? _inventoryTransaction;
        private IInventoryErpPostingRepository? _inventoryErpPosting;
        private IInternalTransferOrderRepository? _internalTransferOrder;
        private IInternalTransferOrderItemRepository? _internalTransferOrderItem;
        private IInventoryWorkflowEventRepository? _inventoryWorkflowEvent;
        private IGoodsIssueRepository? _goodsIssue;
        private IGoodsIssueItemRepository? _goodsIssueItem;
        private IStockAdjustmentRepository? _stockAdjustment;
        private IStockAdjustmentItemRepository? _stockAdjustmentItem;
        private IStockCountRepository? _stockCount;
        private IStockCountItemRepository? _stockCountItem;
        private IStockShortageEnquiryRepository? _stockShortageEnquiry;
        private IInventoryAlertRepository? _inventoryAlert;
        private IRecipeRepository? _recipe;
        private IRecipeIngredientRepository? _recipeIngredient;
        private IRecipeOutletPriceRepository? _recipeOutletPrice;
        private IMaterialOutletPriceRepository? _materialOutletPrice;
        private IPosSalesBatchRepository? _posSalesBatch;
        private IPosSalesTransactionRepository? _posSalesTransaction;
        private IGoodsReceiptRepository? _goodsReceipt;
        private IGoodsReceiptItemRepository? _goodsReceiptItem;
        private IInvoiceRepository? _invoice;
        private IInvoiceItemRepository? _invoiceItem;
        private ICreditMemoRepository? _creditMemo;
        private ICreditMemoItemRepository? _creditMemoItem;
        private IOperationalTaskRepository? _operationalTask;
        private IOperationalAlertRepository? _operationalAlert;
        private IMenuItemRepository? _menuItem;
        private IMenuPlanRepository? _menuPlan;
        private IMenuPlanLineRepository? _menuPlanLine;
        private IMenuPosMappingRepository? _menuPosMapping;
        private IPmsDemandSnapshotRepository? _pmsDemandSnapshot;
        private IMenuEngineeringSettingsRepository? _menuEngineeringSettings;
        private IRecipeLegacyBatchRepository? _recipeLegacyBatch;
        private IRecipeLegacyRecipeRepository? _recipeLegacyRecipe;
        private IRecipeLegacyMaterialMapRepository? _recipeLegacyMaterialMap;
        private IRecipeLegacyImageRepository? _recipeLegacyImage;
        private ISilaUserPurchasingProfileRepository? _silaUserPurchasingProfile;
        private ISilaUserPoFlexConfigRepository? _silaUserPoFlexConfig;
        private ISilaUserPoFlexParamRepository? _silaUserPoFlexParam;
        private ISilaUserPoFlexConditionRepository? _silaUserPoFlexCondition;
        private ISilaVoicePoSessionRepository? _silaVoicePoSession;
        private ISilaVoicePoTurnRepository? _silaVoicePoTurn;
        private ISilaCulinaryAiConfigurationRepository? _silaCulinaryAiConfiguration;
        private ISilaCulinaryRecipeDraftRepository? _silaCulinaryRecipeDraft;
        private ISilaCulinaryRecipeRevisionRepository? _silaCulinaryRecipeRevision;
        private ISilaCulinaryAiUsageLogRepository? _silaCulinaryAiUsageLog;
        private ISilaCulinaryMaterialMappingRepository? _silaCulinaryMaterialMapping;
        private ISilaCulinaryMaterialMappingHistoryRepository? _silaCulinaryMaterialMappingHistory;
        private ISilaCulinaryMaterialAliasRepository? _silaCulinaryMaterialAlias;
        private ISilaCulinaryMaterialFeedbackRepository? _silaCulinaryMaterialFeedback;
        private ISilaCulinaryMaterialIndexStateRepository? _silaCulinaryMaterialIndexState;
        private ISilaCulinaryMaterialRequestRepository? _silaCulinaryMaterialRequest;
        private ISilaCulinaryMaterialRequestLinkRepository? _silaCulinaryMaterialRequestLink;
        private ISilaCulinaryMaterialRequestHistoryRepository? _silaCulinaryMaterialRequestHistory;
        private ISilaCulinaryCostingSnapshotRepository? _silaCulinaryCostingSnapshot;
        private ISilaCulinaryRecipeLifecycleRepository? _silaCulinaryRecipeLifecycle;
        private ISilaCulinaryEventRepository? _silaCulinaryEvent;
        private ISilaCulinaryEventSessionRepository? _silaCulinaryEventSession;
        private ISilaCulinaryEventTemplateRepository? _silaCulinaryEventTemplate;
        private ISilaCulinaryMenuRepository? _silaCulinaryMenu;
        private ISilaCulinaryMenuLineRepository? _silaCulinaryMenuLine;
        private ISilaCulinaryEventRevisionRepository? _silaCulinaryEventRevision;
        private ISilaCulinaryMrpRunRepository? _silaCulinaryMrpRun;
        private ISilaCulinaryMrpLineRepository? _silaCulinaryMrpLine;
        private ISilaCulinaryMrpExceptionRepository? _silaCulinaryMrpException;
        private ISilaCulinaryMrpScenarioRepository? _silaCulinaryMrpScenario;
        private ISilaCulinaryMrpSnapshotRepository? _silaCulinaryMrpSnapshot;
        private ISilaCulinaryProcurementPlanRepository? _silaCulinaryProcurementPlan;
        private ISilaCulinaryProcurementLineRepository? _silaCulinaryProcurementLine;
        private ISilaCulinaryStockReservationRepository? _silaCulinaryStockReservation;
        private ISilaCulinaryProcurementAllocationRepository? _silaCulinaryProcurementAllocation;
        private ISilaCulinaryProcurementExceptionRepository? _silaCulinaryProcurementException;
        private ISilaCulinaryProcurementScenarioRepository? _silaCulinaryProcurementScenario;
        private ISilaCulinaryFinancialConfigRepository? _silaCulinaryFinancialConfig;
        private ISilaCulinaryEventFinancialPlanRepository? _silaCulinaryEventFinancialPlan;
        private ISilaCulinaryEventRevenueLineRepository? _silaCulinaryEventRevenueLine;
        private ISilaCulinaryEventExpenseLineRepository? _silaCulinaryEventExpenseLine;
        private ISilaCulinaryFinancialExceptionRepository? _silaCulinaryFinancialException;
        private ISilaCulinaryFinancialScenarioRepository? _silaCulinaryFinancialScenario;
        private ISilaCulinaryAnalyticsConfigRepository? _silaCulinaryAnalyticsConfig;
        private ISilaCulinarySimulationRepository? _silaCulinarySimulation;
        private ISilaCulinaryOptimizationJobRepository? _silaCulinaryOptimizationJob;
        private ISilaCulinaryRecommendationRepository? _silaCulinaryRecommendation;
        private ISilaCulinaryWasteRecordRepository? _silaCulinaryWasteRecord;
        private ISilaCulinaryAnalyticsAuditRepository? _silaCulinaryAnalyticsAudit;
        private ISilaCulinaryKitchenRepository? _silaCulinaryKitchen;
        private ISilaCulinaryWorkstationRepository? _silaCulinaryWorkstation;
        private ISilaCulinaryEquipmentRepository? _silaCulinaryEquipment;
        private ISilaCulinaryStaffAssignmentRepository? _silaCulinaryStaffAssignment;
        private ISilaCulinaryProductionDemandRepository? _silaCulinaryProductionDemand;
        private ISilaCulinaryProductionPlanRepository? _silaCulinaryProductionPlan;
        private ISilaCulinaryProductionPlanLineRepository? _silaCulinaryProductionPlanLine;
        private ISilaCulinaryProductionPlanVersionRepository? _silaCulinaryProductionPlanVersion;
        private ISilaCulinaryProductionOrderRepository? _silaCulinaryProductionOrder;
        private ISilaCulinaryProductionOrderIngredientRepository? _silaCulinaryProductionOrderIngredient;
        private ISilaCulinaryProductionBatchRepository? _silaCulinaryProductionBatch;
        private ISilaCulinaryProductionTaskRepository? _silaCulinaryProductionTask;
        private ISilaCulinaryProductionPickingLineRepository? _silaCulinaryProductionPickingLine;
        private ISilaCulinaryProductionMaterialIssueRefRepository? _silaCulinaryProductionMaterialIssueRef;
        private ISilaCulinaryProductionQualityCheckpointRepository? _silaCulinaryProductionQualityCheckpoint;
        private ISilaCulinaryProductionQualityResultRepository? _silaCulinaryProductionQualityResult;
        private ISilaCulinaryProductionExceptionRepository? _silaCulinaryProductionException;
        private ISilaCulinaryProductionDispatchRepository? _silaCulinaryProductionDispatch;
        private ISilaCulinaryProductionAuditRepository? _silaCulinaryProductionAudit;
        private ISilaCulinaryReconciliationConfigRepository? _silaCulinaryReconciliationConfig;
        private ISilaCulinaryProductionConsumptionRepository? _silaCulinaryProductionConsumption;
        private ISilaCulinaryAdditionalMaterialRequestRepository? _silaCulinaryAdditionalMaterialRequest;
        private ISilaCulinaryMaterialReturnRepository? _silaCulinaryMaterialReturn;
        private ISilaCulinaryMaterialIssueReversalRepository? _silaCulinaryMaterialIssueReversal;
        private ISilaCulinaryWasteEventRepository? _silaCulinaryWasteEvent;
        private ISilaCulinaryFoodLeftoverRepository? _silaCulinaryFoodLeftover;
        private ISilaCulinaryWasteDisposalRepository? _silaCulinaryWasteDisposal;
        private ISilaCulinaryProductionOutputConfirmationRepository? _silaCulinaryProductionOutputConfirmation;
        private ISilaCulinaryPortionSampleRepository? _silaCulinaryPortionSample;
        private ISilaCulinaryProductionReconciliationRepository? _silaCulinaryProductionReconciliation;
        private ISilaCulinaryProductionReconciliationLineRepository? _silaCulinaryProductionReconciliationLine;
        private ISilaCulinaryLaborAllocationRepository? _silaCulinaryLaborAllocation;
        private ISilaCulinaryCentralKitchenAllocationRepository? _silaCulinaryCentralKitchenAllocation;
        private ISilaCulinaryBuffetReconciliationRepository? _silaCulinaryBuffetReconciliation;
        private ISilaCulinaryEventClosureRepository? _silaCulinaryEventClosure;
        private ISilaCulinaryErpReconciliationRefRepository? _silaCulinaryErpReconciliationRef;
        private ISilaCulinaryHistoricalLearningSnapshotRepository? _silaCulinaryHistoricalLearningSnapshot;
        private ISilaCulinaryReconciliationAuditRepository? _silaCulinaryReconciliationAudit;
        private IBuyerBusinessProfileRepository _buyerBusinessProfileRepository;
        private IBuyerCategoryRepository _buyerCategoryRepository;
        private IAssetRepository _assetRepository;
        private IBuyerBankAccountRepository _buyerBankAccountRepository;
        private IBuyerDeliveryLocationRepository _buyerDeliveryLocationRepository;
        private IBuyerRegistrationRepository _buyerRegistrationRepository;
        private IItemBuyerMasterRepository _itemBuyerMasterRepository;
        private IBulkInsertHelper? _bulkInsertHelper;
        private IBuyerDepartmentRepository _buyerDepartmentRepository;
        private IBuyerCostCenterRepository _buyerCostCenterRepository;
        private IRFQRepository _rfqRepository;
        private IRFQAttachmentMappingRepository _rfqAttachmentMappingRepository;
        private IRFQQuestionRepository _rfqQuestionRepository;
        private IRFQQuestionOptionRepository _rfqQuestionOptionRepository;
        private IRFQItemRepository _rfqItemRepository;
        private IBuyerSupplierMappingRepository _buyerSupplierMappingRepository;

        private IRFQItemAttachmentMappingRepository _rfqItemAttachmentMappingRepository;
        private IRFQSupplierMappingRepository _rfqSupplierMapping;
        private IRFQOrganizationUserMappingRepository _rfqOrganizationUserMapping;

        private ISupplierVerificationRequestRepository _supplierVerificationRequest;
        private IVerificationTemplateRepository _verificationTemplateRepository;
        private IVerificationTemplateQuestionRepository _verificationTemplateQuestionRepository;
        private IVerificationTemplateQuestionOptionRepository _verificationTemplateQuestionOptionRepository;
        private IDefaultVerificationTemplateQuestionRepository _defaultVerificationTemplateQuestionRepository;
        private IDefaultVerificationTemplateRepository _defaultVerificationTemplateRepository;

        private IRFQQuestionAttachmentMappingRepository _rfqQuestionAttachmentMappingRepository;
        private IRFQBlockchainRecordRepository _rfqBlockchainRecordRepository;
        private IExternalSupplierRepository _externalSupplierRepository;
        private IRFQExternalSupplierRepository _rfqExternalSupplierRepository;
        private IMessageThreadRepository _messageThreadRepository;
        private IMessageRepository _messageRepository;
        private IMessageAttachmentRepository _messageAttachmentRepository;
        private IPredefinedMaterialRepository _predefinedMaterialRepository;
        private IApprovalFlowUserMappingRepository _approvalFlowUserMappingRepository;
        private IApprovalFlowPredefinedMaterialMappingRepository _approvalFlowPredefinedMaterialMappingRepository;
        private IPredefinedMaterialApprovalFlowUserMappingRepository _predefinedMaterialApprovalFlowUserMappingRepository;
        private IMasterApprovalFlowRepository _masterApprovalFlowRepository;
        private IExcelMaterialMasterRepository _excelMaterialMasterRepository;
        private IRFQAwardRepository _rfqAwardRepository;
        private IRFQAwardItemRepository _rfqAwardItemRepository;
        private IPredefinedContractRepository _predefinedContractRepository;
        private IPredefinedContractAttachmentRepository _predefinedContractAttachmentRepository;
        private IPredefinedContractApprovalFlowRepository _predefinedContractApprovalFlowRepository;
        private IPredefinedContractApprovalUserMappingRepository _predefinedContractApprovalUserMappingRepository;
        private IContractTemplateRepository _contractTemplateRepository;
        private IContractDetailsRepository _contractDetailsRepository;
        private IContractAttachmentRepository _contractAttachmentRepository;
        private IWeeklyBucketRepository _weeklyBucketRepository;
        private IWeeklyBucketItemRepository _weeklyBucketItemRepository;
        private IWeeklyBucketRecommendationRepository _weeklyBucketRecommendationRepository;
        private IWeeklyBucketApprovalFlowRepository _weeklyBucketApprovalFlowRepository;
        private IWeeklyBucketApprovalUserMappingRepository _weeklyBucketApprovalUserMappingRepository;
        private IWeeklyBucketAuditRepository _weeklyBucketAuditRepository;
        private IBuyerPropertyRepository _buyerPropertyRepository;
        private ICatalogMaterialMappingRepository _catalogMaterialMappingRepository;
        private IPersonalWishlistRepository _personalWishlistRepository;
        private IPersonalWishlistItemRepository _personalWishlistItemRepository;
        private IBuyerOutletRepository _buyerOutletRepository;
        private IBuyerOutletUserMappingRepository _buyerOutletUserMappingRepository;
        private IErpIntegrationRepository _erpIntegrationRepository;
        private IPurchaseDocumentIntegrationRepository _purchaseDocumentIntegrationRepository;
        private IPurchaseOrderRepository _purchaseOrderRepository;
        private IPurchaseOrderItemRepository _purchaseOrderItemRepository;

        private IApiIntegrationConfigurationRepository? _apiIntegrationConfiguration;
        private IApiFieldMappingRepository? _apiFieldMapping;
        private IApiIntegrationExecutionRepository? _apiIntegrationExecution;
        private IIntegrationSchemaSnapshotRepository? _integrationSchemaSnapshot;

        public RepositoryWrapper(RepositoryContext repositoryContext, IUserIdentityService userIdentityService, IConfiguration configuration, ILoggerManager logger)
        {
            _context = repositoryContext;
            _userIdentityService = userIdentityService;
            _logger = logger;
            _configuration = configuration;
            _dbConnectionString = configuration.GetConnectionString("DefaultConnection")!;
        }
        public IBuyerBusinessProfileRepository BuyerBusinessProfile
        {
            get
            {
                if (_buyerBusinessProfileRepository == null)
                {
                    _buyerBusinessProfileRepository = new BuyerBusinessProfileRepository(_context);
                }
                return _buyerBusinessProfileRepository;
            }
        }
        public IBuyerBankAccountRepository BuyerBankAccount
        {
            get
            {
                if (_buyerBankAccountRepository == null)
                {
                    _buyerBankAccountRepository = new BuyerBankAccountRepository(_context);
                }
                return _buyerBankAccountRepository;
            }
        }
        public IAssetRepository Asset
        {
            get
            {
                if (_assetRepository == null)
                {
                    _assetRepository = new AssetRepository(_context);
                }
                return _assetRepository;
            }
        }
        public IBuyerCategoryRepository BuyerCategory
        {
            get
            {
                if (_buyerCategoryRepository == null)
                {
                    _buyerCategoryRepository = new BuyerCategoryRepository(_context);
                }
                return _buyerCategoryRepository;
            }
        }
        public IBuyerDeliveryLocationRepository BuyerDeliveryLocation
        {
            get
            {
                if (_buyerDeliveryLocationRepository == null)
                {
                    _buyerDeliveryLocationRepository = new BuyerDeliveryLocationRepository(_context);
                }
                return _buyerDeliveryLocationRepository;
            }
        }
        public IBuyerRegistrationRepository BuyerRegistration
        {
            get
            {
                if (_buyerRegistrationRepository == null)
                {
                    _buyerRegistrationRepository = new BuyerRegistrationRepository(_context);
                }
                return _buyerRegistrationRepository;
            }
        }
        public IBuyerDepartmentRepository BuyerDepartment
        {
            get
            {
                if (_buyerDepartmentRepository == null)
                {
                    _buyerDepartmentRepository = new BuyerDepartmentRepository(_context);
                }
                return _buyerDepartmentRepository;
            }
        }
        public IBuyerCostCenterRepository BuyerCostCenter
        {
            get
            {
                if (_buyerCostCenterRepository == null)
                {
                    _buyerCostCenterRepository = new BuyerCostCenterRepository(_context);
                }
                return _buyerCostCenterRepository;
            }
        }
        public IRFQRepository RFQ
        {
            get
            {
                if (_rfqRepository == null)
                {
                    _rfqRepository = new RFQRepository(_context);
                }

                return _rfqRepository;
            }
        }
        public IRFQAttachmentMappingRepository RFQAttachmentMapping
        {
            get
            {
                if (_rfqAttachmentMappingRepository == null)
                {
                    _rfqAttachmentMappingRepository =
                        new RFQAttachmentMappingRepository(_context);
                }

                return _rfqAttachmentMappingRepository;
            }
        }
        public IRFQQuestionRepository RFQQuestion
        {
            get
            {
                if (_rfqQuestionRepository == null)
                {
                    _rfqQuestionRepository = new RFQQuestionRepository(_context);
                }

                return _rfqQuestionRepository;
            }
        }

        public IRFQQuestionOptionRepository RFQQuestionOption
        {
            get
            {
                if (_rfqQuestionOptionRepository == null)
                {
                    _rfqQuestionOptionRepository = new RFQQuestionOptionRepository(_context);
                }

                return _rfqQuestionOptionRepository;
            }
        }
        public IRFQItemRepository RFQItem
        {
            get
            {
                if (_rfqItemRepository == null)
                {
                    _rfqItemRepository = new RFQItemRepository(_context);
                }

                return _rfqItemRepository;
            }
        }

        public IRFQItemAttachmentMappingRepository RFQItemAttachmentMapping
        {
            get
            {
                if (_rfqItemAttachmentMappingRepository == null)
                {
                    _rfqItemAttachmentMappingRepository =
                        new RFQItemAttachmentMappingRepository(_context);
                }

                return _rfqItemAttachmentMappingRepository;
            }
        }
        public IBuyerSupplierMappingRepository BuyerSupplierMapping
        {
            get
            {
                if(_buyerSupplierMappingRepository==null)
                {
                    _buyerSupplierMappingRepository=
                    new BuyerSupplierMappingRepository(_context);
                }
                return _buyerSupplierMappingRepository;
            }
        }
         public IRFQSupplierMappingRepository RFQSupplierMapping
        {
            get
            {
                if( _rfqSupplierMapping==null)
                {
                     _rfqSupplierMapping=
                    new RFQSupplierMappingRepository(_context);
                }
                return  _rfqSupplierMapping;
            }
        }
        public IRFQOrganizationUserMappingRepository RFQOrganizationUserMapping
        {
            get
            {
                if (_rfqOrganizationUserMapping == null)
                {
                    _rfqOrganizationUserMapping =
                    new RFQOrganizationUserMappingRepository(_context);
                }
                return _rfqOrganizationUserMapping;
            }
        }
         public ISupplierVerificationRequestRepository SupplierVerificationRequest
        {
            get
            {
                if( _supplierVerificationRequest==null)
                {
                     _supplierVerificationRequest=
                    new SupplierVerificationRequestRepository(_context);
                }
                return  _supplierVerificationRequest;
            }
        }


        public IItemBuyerMasterRepository ItemBuyerMaster
        {
            get
            {
                if (_itemBuyerMasterRepository == null)
                {
                    _itemBuyerMasterRepository =
                        new ItemBuyerMasterRepository(_context);
                }

                return _itemBuyerMasterRepository;
            }
        }
        public IBulkInsertHelper BulkInsertHelper
        {
            get
            {
                if (_bulkInsertHelper == null)
                {
                    _bulkInsertHelper = new BulkInsertHelper(
                        _context,
                        _userIdentityService);
                }

                return _bulkInsertHelper;
            }
        }
         public IVerificationTemplateRepository VerificationTemplate
        {
            get
            {
                if (_verificationTemplateRepository == null)
                {
                   _verificationTemplateRepository = new VerificationTemplateRepository(_context);
                }

                return _verificationTemplateRepository;
            }
        }

         public IVerificationTemplateQuestionRepository VerificationTemplateQuestion
        {
            get
            {
                if (_verificationTemplateQuestionRepository == null)
                {
                   _verificationTemplateQuestionRepository = new VerificationTemplateQuestionRepository(_context);
                }

                return _verificationTemplateQuestionRepository;
            }
        }
        public IVerificationTemplateQuestionOptionRepository VerificationTemplateQuestionOptionRepository
        {
            get
            {
                if (_verificationTemplateQuestionOptionRepository == null)
                {
                   _verificationTemplateQuestionOptionRepository = new VerificationTemplateQuestionOptionRepository(_context);
                }

                return _verificationTemplateQuestionOptionRepository;
            }
        }
            public IDefaultVerificationTemplateQuestionRepository DefaultVerificationTemplateQuestionRepository
        {
            get
            {
                if (_defaultVerificationTemplateQuestionRepository == null)
                {
                   _defaultVerificationTemplateQuestionRepository = new DefaultVerificationTemplateQuestionRepository(_context);
                }

                return _defaultVerificationTemplateQuestionRepository;
            }
        }

         public IDefaultVerificationTemplateRepository DefaultVerificationTemplateRepository
        {
            get
            {
                if (_defaultVerificationTemplateRepository == null)
                {
                   _defaultVerificationTemplateRepository = new DefaultVerificationTemplateRepository(_context);
                }

                return _defaultVerificationTemplateRepository;
            }
        }

        public IRFQQuestionAttachmentMappingRepository RFQQuestionAttachmentMapping
        {
            get
            {
                if (_rfqQuestionAttachmentMappingRepository == null)
                {
                    _rfqQuestionAttachmentMappingRepository = new RFQQuestionAttachmentMappingRepository(_context);
                }

                return _rfqQuestionAttachmentMappingRepository;
            }
        }
        public IRFQBlockchainRecordRepository RFQBlockchainRecord
        {
            get
            {
                if (_rfqBlockchainRecordRepository == null)
                {
                    _rfqBlockchainRecordRepository = new RFQBlockchainRecordRepository(_context);
                }

                return _rfqBlockchainRecordRepository;
            }
        }
        public IExternalSupplierRepository ExternalSupplier
        {
            get
            {
                if (_externalSupplierRepository == null)
                {
                    _externalSupplierRepository = new ExternalSupplierRepository(_context);
                }

                return _externalSupplierRepository;
            }
        }
        public IRFQExternalSupplierRepository RFQExternalSupplier
        {
            get
            {
                if (_rfqExternalSupplierRepository == null)
                {
                    _rfqExternalSupplierRepository = new RFQExternalSupplierRepository(_context);
                }

                return _rfqExternalSupplierRepository;
            }
        }
        public IMessageThreadRepository MessageThread
        {
            get
            {
                if (_messageThreadRepository == null)
                {
                    _messageThreadRepository = new MessageThreadRepository(_context);
                }

                return _messageThreadRepository;
            }
        }
        public IMessageRepository Message
        {
            get
            {
                if (_messageRepository == null)
                {
                    _messageRepository = new MessageRepository(_context);
                }

                return _messageRepository;
            }
        }
        public IMessageAttachmentRepository MessageAttachment
        {
            get
            {
                if (_messageAttachmentRepository == null)
                {
                    _messageAttachmentRepository = new MessageAttachmentRepository(_context);
                }

                return _messageAttachmentRepository;
            }
        }
        public IPredefinedMaterialRepository PredefinedMaterial
        {
            get
            {
                if (_predefinedMaterialRepository == null)
                {
                    _predefinedMaterialRepository = new PredefinedMaterialRepository(_context);
                }

                return _predefinedMaterialRepository;
            }
        }
        public IApprovalFlowUserMappingRepository ApprovalFlowUserMapping
        {
            get
            {
                if (_approvalFlowUserMappingRepository == null)
                {
                    _approvalFlowUserMappingRepository = new ApprovalFlowUserMappingRepository(_context);
                }

                return _approvalFlowUserMappingRepository;
            }
        }
        public IApprovalFlowPredefinedMaterialMappingRepository ApprovalFlowPredefinedMaterialMapping
        {
            get
            {
                if (_approvalFlowPredefinedMaterialMappingRepository == null)
                {
                    _approvalFlowPredefinedMaterialMappingRepository = new ApprovalFlowPredefinedMaterialMappingRepository(_context);
                }

                return _approvalFlowPredefinedMaterialMappingRepository;
            }
        }
        public IPredefinedMaterialApprovalFlowUserMappingRepository PredefinedMaterialApprovalFlowUserMapping
        {
            get
            {
                if (_predefinedMaterialApprovalFlowUserMappingRepository == null)
                {
                    _predefinedMaterialApprovalFlowUserMappingRepository = new PredefinedMaterialApprovalFlowUserMappingRepository(_context);
                }

                return _predefinedMaterialApprovalFlowUserMappingRepository;
            }
        }
        public IMasterApprovalFlowRepository MasterApprovalFlow
        {
            get
            {
                if (_masterApprovalFlowRepository == null)
                {
                    _masterApprovalFlowRepository = new MasterApprovalFlowRepositoty(_context);
                }

                return _masterApprovalFlowRepository;
            }
        }
        public IExcelMaterialMasterRepository ExcelMaterialMaster
        {
            get
            {
                if (_excelMaterialMasterRepository == null)
                {
                    _excelMaterialMasterRepository = new ExcelMaterialMasterRepository(_context);
                }

                return _excelMaterialMasterRepository;
            }
        }
        public IRFQAwardRepository RFQAward
        {
            get
            {
                if (_rfqAwardRepository == null)
                {
                    _rfqAwardRepository = new RFQAwardRepository(_context);
                }
                return _rfqAwardRepository;
            }
        }
        public IRFQAwardItemRepository RFQAwardItem
        {
            get
            {
                if (_rfqAwardItemRepository == null)
                {
                    _rfqAwardItemRepository = new RFQAwardItemRepository(_context);
                }
                return _rfqAwardItemRepository;
            }
        }
        public IPredefinedContractRepository PredefinedContract
        {
            get
            {
                if (_predefinedContractRepository == null)
                {
                    _predefinedContractRepository = new PredefinedContractRepository(_context);
                }
                return _predefinedContractRepository;
            }
        }
        public IPredefinedContractAttachmentRepository PredefinedContractAttachment
        {
            get
            {
                if (_predefinedContractAttachmentRepository == null)
                {
                    _predefinedContractAttachmentRepository = new PredefinedContractAttachmentRepository(_context);
                }
                return _predefinedContractAttachmentRepository;
            }
        }
        public IPredefinedContractApprovalFlowRepository PredefinedContractApprovalFlow
        {
            get
            {
                if (_predefinedContractApprovalFlowRepository == null)
                {
                    _predefinedContractApprovalFlowRepository = new PredefinedContractApprovalFlowRepository(_context);
                }
                return _predefinedContractApprovalFlowRepository;
            }
        }
        public IPredefinedContractApprovalUserMappingRepository PredefinedContractApprovalUserMapping
        {
            get
            {
                if (_predefinedContractApprovalUserMappingRepository == null)
                {
                    _predefinedContractApprovalUserMappingRepository = new PredefinedContractApprovalUserMappingRepository(_context);
                }
                return _predefinedContractApprovalUserMappingRepository;
            }
        }
        public IContractTemplateRepository ContractTemplate
        {
            get
            {
                if (_contractTemplateRepository == null)
                {
                    _contractTemplateRepository = new ContractTemplateRepository(_context);
                }
                return _contractTemplateRepository;
            }
        }
        public IContractDetailsRepository ContractDetails
        {
            get
            {
                if (_contractDetailsRepository == null)
                {
                    _contractDetailsRepository = new ContractDetailsRepository(_context);
                }
                return _contractDetailsRepository;
            }
        }
        public IContractAttachmentRepository ContractAttachment
        {
            get
            {
                if (_contractAttachmentRepository == null)
                {
                    _contractAttachmentRepository = new ContractAttachmentRepository(_context);
                }
                return _contractAttachmentRepository;
            }
        }
        public IWeeklyBucketRepository WeeklyBucket
        {
            get
            {
                if (_weeklyBucketRepository == null)
                {
                    _weeklyBucketRepository = new WeeklyBucketRepository(_context);
                }
                return _weeklyBucketRepository;
            }
        }
        public IWeeklyBucketItemRepository WeeklyBucketItem
        {
            get
            {
                if (_weeklyBucketItemRepository == null)
                {
                    _weeklyBucketItemRepository = new WeeklyBucketItemRepository(_context);
                }
                return _weeklyBucketItemRepository;
            }
        }
        public IWeeklyBucketRecommendationRepository WeeklyBucketRecommendation
        {
            get
            {
                if (_weeklyBucketRecommendationRepository == null)
                {
                    _weeklyBucketRecommendationRepository = new WeeklyBucketRecommendationRepository(_context);
                }
                return _weeklyBucketRecommendationRepository;
            }
        }
        public IWeeklyBucketApprovalFlowRepository WeeklyBucketApprovalFlow
        {
            get
            {
                if (_weeklyBucketApprovalFlowRepository == null)
                {
                    _weeklyBucketApprovalFlowRepository = new WeeklyBucketApprovalFlowRepository(_context);
                }
                return _weeklyBucketApprovalFlowRepository;
            }
        }
        public IWeeklyBucketApprovalUserMappingRepository WeeklyBucketApprovalUserMapping
        {
            get
            {
                if (_weeklyBucketApprovalUserMappingRepository == null)
                {
                    _weeklyBucketApprovalUserMappingRepository = new WeeklyBucketApprovalUserMappingRepository(_context);
                }
                return _weeklyBucketApprovalUserMappingRepository;
            }
        }
        public IWeeklyBucketAuditRepository WeeklyBucketAudit
        {
            get
            {
                if (_weeklyBucketAuditRepository == null)
                {
                    _weeklyBucketAuditRepository = new WeeklyBucketAuditRepository(_context);
                }
                return _weeklyBucketAuditRepository;
            }
        }
        public IBuyerPropertyRepository BuyerProperty
        {
            get
            {
                if (_buyerPropertyRepository == null)
                {
                    _buyerPropertyRepository = new BuyerPropertyRepository(_context);
                }
                return _buyerPropertyRepository;
            }
        }
        public ICatalogMaterialMappingRepository CatalogMaterialMapping
        {
            get
            {
                if (_catalogMaterialMappingRepository == null)
                {
                    _catalogMaterialMappingRepository = new CatalogMaterialMappingRepository(_context);
                }
                return _catalogMaterialMappingRepository;
            }
        }
        public IPersonalWishlistRepository PersonalWishlist
        {
            get
            {
                if (_personalWishlistRepository == null)
                {
                    _personalWishlistRepository = new PersonalWishlistRepository(_context);
                }
                return _personalWishlistRepository;
            }
        }
        public IPersonalWishlistItemRepository PersonalWishlistItem
        {
            get
            {
                if (_personalWishlistItemRepository == null)
                {
                    _personalWishlistItemRepository = new PersonalWishlistItemRepository(_context);
                }
                return _personalWishlistItemRepository;
            }
        }
        public IBuyerOutletRepository BuyerOutlet
        {
            get
            {
                if (_buyerOutletRepository == null)
                {
                    _buyerOutletRepository = new BuyerOutletRepository(_context);
                }
                return _buyerOutletRepository;
            }
        }
        public IBuyerOutletUserMappingRepository BuyerOutletUserMapping
        {
            get
            {
                if (_buyerOutletUserMappingRepository == null)
                {
                    _buyerOutletUserMappingRepository = new BuyerOutletUserMappingRepository(_context);
                }
                return _buyerOutletUserMappingRepository;
            }
        }
        public IErpIntegrationRepository ErpIntegration
        {
            get
            {
                if (_erpIntegrationRepository == null)
                {
                    _erpIntegrationRepository = new ErpIntegrationRepository(_context);
                }
                return _erpIntegrationRepository;
            }
        }
        public IPurchaseDocumentIntegrationRepository PurchaseDocumentIntegration
        {
            get
            {
                if (_purchaseDocumentIntegrationRepository == null)
                {
                    _purchaseDocumentIntegrationRepository = new PurchaseDocumentIntegrationRepository(_context);
                }
                return _purchaseDocumentIntegrationRepository;
            }
        }
        public IPurchaseOrderRepository PurchaseOrder
        {
            get
            {
                if (_purchaseOrderRepository == null)
                {
                    _purchaseOrderRepository = new PurchaseOrderRepository(_context);
                }
                return _purchaseOrderRepository;
            }
        }
        public IPurchaseOrderItemRepository PurchaseOrderItem
        {
            get
            {
                if (_purchaseOrderItemRepository == null)
                {
                    _purchaseOrderItemRepository = new PurchaseOrderItemRepository(_context);
                }
                return _purchaseOrderItemRepository;
            }
        }

        public IApiIntegrationConfigurationRepository ApiIntegrationConfiguration
        {
            get
            {
                _apiIntegrationConfiguration ??= new ApiIntegrationConfigurationRepository(_context);
                return _apiIntegrationConfiguration;
            }
        }

        public IApiFieldMappingRepository ApiFieldMapping
        {
            get
            {
                _apiFieldMapping ??= new ApiFieldMappingRepository(_context);
                return _apiFieldMapping;
            }
        }

        public IApiIntegrationExecutionRepository ApiIntegrationExecution
        {
            get
            {
                _apiIntegrationExecution ??= new ApiIntegrationExecutionRepository(_context);
                return _apiIntegrationExecution;
            }
        }

        public IIntegrationSchemaSnapshotRepository IntegrationSchemaSnapshot
        {
            get
            {
                _integrationSchemaSnapshot ??= new IntegrationSchemaSnapshotRepository(_context);
                return _integrationSchemaSnapshot;
            }
        }

        public IMaterialUomConversionRepository MaterialUomConversion
        {
            get
            {
                _materialUomConversion ??= new MaterialUomConversionRepository(_context);
                return _materialUomConversion;
            }
        }

        public IInventoryLocationRepository InventoryLocation
        {
            get
            {
                _inventoryLocation ??= new InventoryLocationRepository(_context);
                return _inventoryLocation;
            }
        }

        public IInventoryLocationUserMappingRepository InventoryLocationUserMapping
        {
            get
            {
                _inventoryLocationUserMapping ??= new InventoryLocationUserMappingRepository(_context);
                return _inventoryLocationUserMapping;
            }
        }

        public IInventoryLocationMaterialRepository InventoryLocationMaterial
        {
            get
            {
                _inventoryLocationMaterial ??= new InventoryLocationMaterialRepository(_context);
                return _inventoryLocationMaterial;
            }
        }

        public IInventoryBalanceRepository InventoryBalance
        {
            get
            {
                _inventoryBalance ??= new InventoryBalanceRepository(_context);
                return _inventoryBalance;
            }
        }

        public IInventoryTransactionRepository InventoryTransaction
        {
            get
            {
                _inventoryTransaction ??= new InventoryTransactionRepository(_context);
                return _inventoryTransaction;
            }
        }

        public IInventoryErpPostingRepository InventoryErpPosting
        {
            get
            {
                _inventoryErpPosting ??= new InventoryErpPostingRepository(_context);
                return _inventoryErpPosting;
            }
        }

        public IInternalTransferOrderRepository InternalTransferOrder
        {
            get
            {
                _internalTransferOrder ??= new InternalTransferOrderRepository(_context);
                return _internalTransferOrder;
            }
        }

        public IInternalTransferOrderItemRepository InternalTransferOrderItem
        {
            get
            {
                _internalTransferOrderItem ??= new InternalTransferOrderItemRepository(_context);
                return _internalTransferOrderItem;
            }
        }

        public IInventoryWorkflowEventRepository InventoryWorkflowEvent
        {
            get
            {
                _inventoryWorkflowEvent ??= new InventoryWorkflowEventRepository(_context);
                return _inventoryWorkflowEvent;
            }
        }

        public IGoodsIssueRepository GoodsIssue
        {
            get
            {
                _goodsIssue ??= new GoodsIssueRepository(_context);
                return _goodsIssue;
            }
        }

        public IGoodsIssueItemRepository GoodsIssueItem
        {
            get
            {
                _goodsIssueItem ??= new GoodsIssueItemRepository(_context);
                return _goodsIssueItem;
            }
        }

        public IStockAdjustmentRepository StockAdjustment
        {
            get
            {
                _stockAdjustment ??= new StockAdjustmentRepository(_context);
                return _stockAdjustment;
            }
        }

        public IStockAdjustmentItemRepository StockAdjustmentItem
        {
            get
            {
                _stockAdjustmentItem ??= new StockAdjustmentItemRepository(_context);
                return _stockAdjustmentItem;
            }
        }

        public IStockCountRepository StockCount
        {
            get
            {
                _stockCount ??= new StockCountRepository(_context);
                return _stockCount;
            }
        }

        public IStockCountItemRepository StockCountItem
        {
            get
            {
                _stockCountItem ??= new StockCountItemRepository(_context);
                return _stockCountItem;
            }
        }

        public IStockShortageEnquiryRepository StockShortageEnquiry
        {
            get
            {
                _stockShortageEnquiry ??= new StockShortageEnquiryRepository(_context);
                return _stockShortageEnquiry;
            }
        }

        public IInventoryAlertRepository InventoryAlert
        {
            get
            {
                _inventoryAlert ??= new InventoryAlertRepository(_context);
                return _inventoryAlert;
            }
        }

        public IRecipeRepository Recipe
        {
            get
            {
                _recipe ??= new RecipeRepository(_context);
                return _recipe;
            }
        }

        public IRecipeIngredientRepository RecipeIngredient
        {
            get
            {
                _recipeIngredient ??= new RecipeIngredientRepository(_context);
                return _recipeIngredient;
            }
        }

        public IRecipeOutletPriceRepository RecipeOutletPrice
        {
            get
            {
                _recipeOutletPrice ??= new RecipeOutletPriceRepository(_context);
                return _recipeOutletPrice;
            }
        }


        public IMaterialOutletPriceRepository MaterialOutletPrice
        {
            get
            {
                _materialOutletPrice ??= new MaterialOutletPriceRepository(_context);
                return _materialOutletPrice;
            }
        }

        public IPosSalesBatchRepository PosSalesBatch
        {
            get
            {
                _posSalesBatch ??= new PosSalesBatchRepository(_context);
                return _posSalesBatch;
            }
        }

        public IPosSalesTransactionRepository PosSalesTransaction
        {
            get
            {
                _posSalesTransaction ??= new PosSalesTransactionRepository(_context);
                return _posSalesTransaction;
            }
        }

        public IGoodsReceiptRepository GoodsReceipt
        {
            get
            {
                _goodsReceipt ??= new GoodsReceiptRepository(_context);
                return _goodsReceipt;
            }
        }

        public IGoodsReceiptItemRepository GoodsReceiptItem
        {
            get
            {
                _goodsReceiptItem ??= new GoodsReceiptItemRepository(_context);
                return _goodsReceiptItem;
            }
        }

        public IInvoiceRepository Invoice
        {
            get
            {
                _invoice ??= new InvoiceRepository(_context);
                return _invoice;
            }
        }

        public IInvoiceItemRepository InvoiceItem
        {
            get
            {
                _invoiceItem ??= new InvoiceItemRepository(_context);
                return _invoiceItem;
            }
        }

        public ICreditMemoRepository CreditMemo
        {
            get
            {
                _creditMemo ??= new CreditMemoRepository(_context);
                return _creditMemo;
            }
        }

        public ICreditMemoItemRepository CreditMemoItem
        {
            get
            {
                _creditMemoItem ??= new CreditMemoItemRepository(_context);
                return _creditMemoItem;
            }
        }

        public IOperationalTaskRepository OperationalTask
        {
            get
            {
                _operationalTask ??= new OperationalTaskRepository(_context);
                return _operationalTask;
            }
        }

        public IOperationalAlertRepository OperationalAlert
        {
            get
            {
                _operationalAlert ??= new OperationalAlertRepository(_context);
                return _operationalAlert;
            }
        }

        public IRecipeFamilyRepository RecipeFamily
        {
            get
            {
                _recipeFamily ??= new RecipeFamilyRepository(_context);
                return _recipeFamily;
            }
        }

        public IRecipeCategoryRepository RecipeCategory
        {
            get
            {
                _recipeCategory ??= new RecipeCategoryRepository(_context);
                return _recipeCategory;
            }
        }

        public IGoodsIssueCostCenterRepository GoodsIssueCostCenter
        {
            get
            {
                _goodsIssueCostCenter ??= new GoodsIssueCostCenterRepository(_context);
                return _goodsIssueCostCenter;
            }
        }

        public ISilaApprovalStepRepository SilaApprovalStep
        {
            get
            {
                _silaApprovalStep ??= new SilaApprovalStepRepository(_context);
                return _silaApprovalStep;
            }
        }

        public IPosSourceRepository PosSource
        {
            get
            {
                _posSource ??= new PosSourceRepository(_context);
                return _posSource;
            }
        }

        public IPosOutletMappingRepository PosOutletMapping
        {
            get
            {
                _posOutletMapping ??= new PosOutletMappingRepository(_context);
                return _posOutletMapping;
            }
        }

        public IPosItemMappingRepository PosItemMapping
        {
            get
            {
                _posItemMapping ??= new PosItemMappingRepository(_context);
                return _posItemMapping;
            }
        }

        public IMaterialPriceChangeRepository MaterialPriceChange
        {
            get
            {
                _materialPriceChange ??= new MaterialPriceChangeRepository(_context);
                return _materialPriceChange;
            }
        }

        public IInternalPurchaseRequestRepository InternalPurchaseRequest
        {
            get
            {
                _internalPurchaseRequest ??= new InternalPurchaseRequestRepository(_context);
                return _internalPurchaseRequest;
            }
        }

        public IQuickTransferPolicyRepository QuickTransferPolicy
        {
            get
            {
                _quickTransferPolicy ??= new QuickTransferPolicyRepository(_context);
                return _quickTransferPolicy;
            }
        }

        public IPhysicalInventoryRequestRepository PhysicalInventoryRequest
        {
            get
            {
                _physicalInventoryRequest ??= new PhysicalInventoryRequestRepository(_context);
                return _physicalInventoryRequest;
            }
        }

        public ILocationMaterialThresholdRepository LocationMaterialThreshold
        {
            get
            {
                _locationMaterialThreshold ??= new LocationMaterialThresholdRepository(_context);
                return _locationMaterialThreshold;
            }
        }

        public ISilaSupplierRepository SilaSupplier
        {
            get
            {
                _silaSupplier ??= new SilaSupplierRepository(_context);
                return _silaSupplier;
            }
        }

        public ISilaPlantRepository SilaPlant
        {
            get
            {
                _silaPlant ??= new SilaPlantRepository(_context);
                return _silaPlant;
            }
        }

        public ISilaLocationLookupRepository SilaLocationLookup
        {
            get
            {
                _silaLocationLookup ??= new SilaLocationLookupRepository(_context);
                return _silaLocationLookup;
            }
        }

        public ICompanyCodeMasterRepository CompanyCodeMaster
        {
            get
            {
                _companyCodeMaster ??= new CompanyCodeMasterRepository(_context);
                return _companyCodeMaster;
            }
        }

        public IInvoiceExtractionRepository InvoiceExtraction
        {
            get
            {
                _invoiceExtraction ??= new InvoiceExtractionRepository(_context);
                return _invoiceExtraction;
            }
        }

        public ISilaOcrConfigurationRepository SilaOcrConfiguration
        {
            get
            {
                _silaOcrConfiguration ??= new SilaOcrConfigurationRepository(_context);
                return _silaOcrConfiguration;
            }
        }

        public IRecipeSubstitutionProposalRepository RecipeSubstitutionProposal
        {
            get
            {
                _recipeSubstitutionProposal ??= new RecipeSubstitutionProposalRepository(_context);
                return _recipeSubstitutionProposal;
            }
        }

        public IInventoryEvidenceRepository InventoryEvidence
        {
            get
            {
                _inventoryEvidence ??= new InventoryEvidenceRepository(_context);
                return _inventoryEvidence;
            }
        }

        public ISilaUserPreferenceRepository SilaUserPreference
        {
            get
            {
                _silaUserPreference ??= new SilaUserPreferenceRepository(_context);
                return _silaUserPreference;
            }
        }

        public IApprovedIngredientSubstitutionRepository ApprovedIngredientSubstitution
        {
            get
            {
                _approvedIngredientSubstitution ??= new ApprovedIngredientSubstitutionRepository(_context);
                return _approvedIngredientSubstitution;
            }
        }

        public IIngredientSwapRecordRepository IngredientSwapRecord
        {
            get
            {
                _ingredientSwapRecord ??= new IngredientSwapRecordRepository(_context);
                return _ingredientSwapRecord;
            }
        }

        public ILocationIngredientSwapSettingsRepository LocationIngredientSwapSettings
        {
            get
            {
                _locationIngredientSwapSettings ??= new LocationIngredientSwapSettingsRepository(_context);
                return _locationIngredientSwapSettings;
            }
        }

        public IStockCountPhotoRepository StockCountPhoto
        {
            get
            {
                _stockCountPhoto ??= new StockCountPhotoRepository(_context);
                return _stockCountPhoto;
            }
        }

        public ISilaDocumentSequenceRepository SilaDocumentSequence
        {
            get
            {
                _silaDocumentSequence ??= new SilaDocumentSequenceRepository(_context);
                return _silaDocumentSequence;
            }
        }

        public IMenuItemRepository MenuItem
        {
            get
            {
                _menuItem ??= new MenuItemRepository(_context);
                return _menuItem;
            }
        }

        public IMenuPlanRepository MenuPlan
        {
            get
            {
                _menuPlan ??= new MenuPlanRepository(_context);
                return _menuPlan;
            }
        }

        public IMenuPlanLineRepository MenuPlanLine
        {
            get
            {
                _menuPlanLine ??= new MenuPlanLineRepository(_context);
                return _menuPlanLine;
            }
        }

        public IMenuPosMappingRepository MenuPosMapping
        {
            get
            {
                _menuPosMapping ??= new MenuPosMappingRepository(_context);
                return _menuPosMapping;
            }
        }

        public IPmsDemandSnapshotRepository PmsDemandSnapshot
        {
            get
            {
                _pmsDemandSnapshot ??= new PmsDemandSnapshotRepository(_context);
                return _pmsDemandSnapshot;
            }
        }

        public IMenuEngineeringSettingsRepository MenuEngineeringSettings
        {
            get
            {
                _menuEngineeringSettings ??= new MenuEngineeringSettingsRepository(_context);
                return _menuEngineeringSettings;
            }
        }

        public IRecipeLegacyBatchRepository RecipeLegacyBatch
        {
            get
            {
                _recipeLegacyBatch ??= new RecipeLegacyBatchRepository(_context);
                return _recipeLegacyBatch;
            }
        }

        public IRecipeLegacyRecipeRepository RecipeLegacyRecipe
        {
            get
            {
                _recipeLegacyRecipe ??= new RecipeLegacyRecipeRepository(_context);
                return _recipeLegacyRecipe;
            }
        }

        public IRecipeLegacyMaterialMapRepository RecipeLegacyMaterialMap
        {
            get
            {
                _recipeLegacyMaterialMap ??= new RecipeLegacyMaterialMapRepository(_context);
                return _recipeLegacyMaterialMap;
            }
        }

        public IRecipeLegacyImageRepository RecipeLegacyImage
        {
            get
            {
                _recipeLegacyImage ??= new RecipeLegacyImageRepository(_context);
                return _recipeLegacyImage;
            }
        }

        public ISilaUserPurchasingProfileRepository SilaUserPurchasingProfile
        {
            get
            {
                _silaUserPurchasingProfile ??= new SilaUserPurchasingProfileRepository(_context);
                return _silaUserPurchasingProfile;
            }
        }

        public ISilaUserPoFlexConfigRepository SilaUserPoFlexConfig
        {
            get
            {
                _silaUserPoFlexConfig ??= new SilaUserPoFlexConfigRepository(_context);
                return _silaUserPoFlexConfig;
            }
        }

        public ISilaUserPoFlexParamRepository SilaUserPoFlexParam
        {
            get
            {
                _silaUserPoFlexParam ??= new SilaUserPoFlexParamRepository(_context);
                return _silaUserPoFlexParam;
            }
        }

        public ISilaUserPoFlexConditionRepository SilaUserPoFlexCondition
        {
            get
            {
                _silaUserPoFlexCondition ??= new SilaUserPoFlexConditionRepository(_context);
                return _silaUserPoFlexCondition;
            }
        }

        public ISilaVoicePoSessionRepository SilaVoicePoSession
        {
            get
            {
                _silaVoicePoSession ??= new SilaVoicePoSessionRepository(_context);
                return _silaVoicePoSession;
            }
        }

        public ISilaVoicePoTurnRepository SilaVoicePoTurn
        {
            get
            {
                _silaVoicePoTurn ??= new SilaVoicePoTurnRepository(_context);
                return _silaVoicePoTurn;
            }
        }

        public ISilaCulinaryAiConfigurationRepository SilaCulinaryAiConfiguration
        {
            get
            {
                _silaCulinaryAiConfiguration ??= new SilaCulinaryAiConfigurationRepository(_context);
                return _silaCulinaryAiConfiguration;
            }
        }

        public ISilaCulinaryRecipeDraftRepository SilaCulinaryRecipeDraft
        {
            get
            {
                _silaCulinaryRecipeDraft ??= new SilaCulinaryRecipeDraftRepository(_context);
                return _silaCulinaryRecipeDraft;
            }
        }

        public ISilaCulinaryRecipeRevisionRepository SilaCulinaryRecipeRevision
        {
            get
            {
                _silaCulinaryRecipeRevision ??= new SilaCulinaryRecipeRevisionRepository(_context);
                return _silaCulinaryRecipeRevision;
            }
        }

        public ISilaCulinaryAiUsageLogRepository SilaCulinaryAiUsageLog
        {
            get
            {
                _silaCulinaryAiUsageLog ??= new SilaCulinaryAiUsageLogRepository(_context);
                return _silaCulinaryAiUsageLog;
            }
        }

        public ISilaCulinaryMaterialMappingRepository SilaCulinaryMaterialMapping
        {
            get
            {
                _silaCulinaryMaterialMapping ??= new SilaCulinaryMaterialMappingRepository(_context);
                return _silaCulinaryMaterialMapping;
            }
        }

        public ISilaCulinaryMaterialMappingHistoryRepository SilaCulinaryMaterialMappingHistory
        {
            get
            {
                _silaCulinaryMaterialMappingHistory ??= new SilaCulinaryMaterialMappingHistoryRepository(_context);
                return _silaCulinaryMaterialMappingHistory;
            }
        }

        public ISilaCulinaryMaterialAliasRepository SilaCulinaryMaterialAlias
        {
            get
            {
                _silaCulinaryMaterialAlias ??= new SilaCulinaryMaterialAliasRepository(_context);
                return _silaCulinaryMaterialAlias;
            }
        }

        public ISilaCulinaryMaterialFeedbackRepository SilaCulinaryMaterialFeedback
        {
            get
            {
                _silaCulinaryMaterialFeedback ??= new SilaCulinaryMaterialFeedbackRepository(_context);
                return _silaCulinaryMaterialFeedback;
            }
        }

        public ISilaCulinaryMaterialIndexStateRepository SilaCulinaryMaterialIndexState
        {
            get
            {
                _silaCulinaryMaterialIndexState ??= new SilaCulinaryMaterialIndexStateRepository(_context);
                return _silaCulinaryMaterialIndexState;
            }
        }

        public ISilaCulinaryMaterialRequestRepository SilaCulinaryMaterialRequest
        {
            get
            {
                _silaCulinaryMaterialRequest ??= new SilaCulinaryMaterialRequestRepository(_context);
                return _silaCulinaryMaterialRequest;
            }
        }

        public ISilaCulinaryMaterialRequestLinkRepository SilaCulinaryMaterialRequestLink
        {
            get
            {
                _silaCulinaryMaterialRequestLink ??= new SilaCulinaryMaterialRequestLinkRepository(_context);
                return _silaCulinaryMaterialRequestLink;
            }
        }

        public ISilaCulinaryMaterialRequestHistoryRepository SilaCulinaryMaterialRequestHistory
        {
            get
            {
                _silaCulinaryMaterialRequestHistory ??= new SilaCulinaryMaterialRequestHistoryRepository(_context);
                return _silaCulinaryMaterialRequestHistory;
            }
        }

        public ISilaCulinaryCostingSnapshotRepository SilaCulinaryCostingSnapshot
        {
            get
            {
                _silaCulinaryCostingSnapshot ??= new SilaCulinaryCostingSnapshotRepository(_context);
                return _silaCulinaryCostingSnapshot;
            }
        }

        public ISilaCulinaryRecipeLifecycleRepository SilaCulinaryRecipeLifecycle
        {
            get
            {
                _silaCulinaryRecipeLifecycle ??= new SilaCulinaryRecipeLifecycleRepository(_context);
                return _silaCulinaryRecipeLifecycle;
            }
        }

        public ISilaCulinaryEventRepository SilaCulinaryEvent
        {
            get
            {
                _silaCulinaryEvent ??= new SilaCulinaryEventRepository(_context);
                return _silaCulinaryEvent;
            }
        }

        public ISilaCulinaryEventSessionRepository SilaCulinaryEventSession
        {
            get
            {
                _silaCulinaryEventSession ??= new SilaCulinaryEventSessionRepository(_context);
                return _silaCulinaryEventSession;
            }
        }

        public ISilaCulinaryEventTemplateRepository SilaCulinaryEventTemplate
        {
            get
            {
                _silaCulinaryEventTemplate ??= new SilaCulinaryEventTemplateRepository(_context);
                return _silaCulinaryEventTemplate;
            }
        }

        public ISilaCulinaryMenuRepository SilaCulinaryMenu
        {
            get
            {
                _silaCulinaryMenu ??= new SilaCulinaryMenuRepository(_context);
                return _silaCulinaryMenu;
            }
        }

        public ISilaCulinaryMenuLineRepository SilaCulinaryMenuLine
        {
            get
            {
                _silaCulinaryMenuLine ??= new SilaCulinaryMenuLineRepository(_context);
                return _silaCulinaryMenuLine;
            }
        }

        public ISilaCulinaryEventRevisionRepository SilaCulinaryEventRevision
        {
            get
            {
                _silaCulinaryEventRevision ??= new SilaCulinaryEventRevisionRepository(_context);
                return _silaCulinaryEventRevision;
            }
        }

        public ISilaCulinaryMrpRunRepository SilaCulinaryMrpRun
        {
            get
            {
                _silaCulinaryMrpRun ??= new SilaCulinaryMrpRunRepository(_context);
                return _silaCulinaryMrpRun;
            }
        }

        public ISilaCulinaryMrpLineRepository SilaCulinaryMrpLine
        {
            get
            {
                _silaCulinaryMrpLine ??= new SilaCulinaryMrpLineRepository(_context);
                return _silaCulinaryMrpLine;
            }
        }

        public ISilaCulinaryMrpExceptionRepository SilaCulinaryMrpException
        {
            get
            {
                _silaCulinaryMrpException ??= new SilaCulinaryMrpExceptionRepository(_context);
                return _silaCulinaryMrpException;
            }
        }

        public ISilaCulinaryMrpScenarioRepository SilaCulinaryMrpScenario
        {
            get
            {
                _silaCulinaryMrpScenario ??= new SilaCulinaryMrpScenarioRepository(_context);
                return _silaCulinaryMrpScenario;
            }
        }

        public ISilaCulinaryMrpSnapshotRepository SilaCulinaryMrpSnapshot
        {
            get
            {
                _silaCulinaryMrpSnapshot ??= new SilaCulinaryMrpSnapshotRepository(_context);
                return _silaCulinaryMrpSnapshot;
            }
        }

        public ISilaCulinaryProcurementPlanRepository SilaCulinaryProcurementPlan
        {
            get
            {
                _silaCulinaryProcurementPlan ??= new SilaCulinaryProcurementPlanRepository(_context);
                return _silaCulinaryProcurementPlan;
            }
        }

        public ISilaCulinaryProcurementLineRepository SilaCulinaryProcurementLine
        {
            get
            {
                _silaCulinaryProcurementLine ??= new SilaCulinaryProcurementLineRepository(_context);
                return _silaCulinaryProcurementLine;
            }
        }

        public ISilaCulinaryStockReservationRepository SilaCulinaryStockReservation
        {
            get
            {
                _silaCulinaryStockReservation ??= new SilaCulinaryStockReservationRepository(_context);
                return _silaCulinaryStockReservation;
            }
        }

        public ISilaCulinaryProcurementAllocationRepository SilaCulinaryProcurementAllocation
        {
            get
            {
                _silaCulinaryProcurementAllocation ??= new SilaCulinaryProcurementAllocationRepository(_context);
                return _silaCulinaryProcurementAllocation;
            }
        }

        public ISilaCulinaryProcurementExceptionRepository SilaCulinaryProcurementException
        {
            get
            {
                _silaCulinaryProcurementException ??= new SilaCulinaryProcurementExceptionRepository(_context);
                return _silaCulinaryProcurementException;
            }
        }

        public ISilaCulinaryProcurementScenarioRepository SilaCulinaryProcurementScenario
        {
            get
            {
                _silaCulinaryProcurementScenario ??= new SilaCulinaryProcurementScenarioRepository(_context);
                return _silaCulinaryProcurementScenario;
            }
        }

        public ISilaCulinaryFinancialConfigRepository SilaCulinaryFinancialConfig
        {
            get
            {
                _silaCulinaryFinancialConfig ??= new SilaCulinaryFinancialConfigRepository(_context);
                return _silaCulinaryFinancialConfig;
            }
        }

        public ISilaCulinaryEventFinancialPlanRepository SilaCulinaryEventFinancialPlan
        {
            get
            {
                _silaCulinaryEventFinancialPlan ??= new SilaCulinaryEventFinancialPlanRepository(_context);
                return _silaCulinaryEventFinancialPlan;
            }
        }

        public ISilaCulinaryEventRevenueLineRepository SilaCulinaryEventRevenueLine
        {
            get
            {
                _silaCulinaryEventRevenueLine ??= new SilaCulinaryEventRevenueLineRepository(_context);
                return _silaCulinaryEventRevenueLine;
            }
        }

        public ISilaCulinaryEventExpenseLineRepository SilaCulinaryEventExpenseLine
        {
            get
            {
                _silaCulinaryEventExpenseLine ??= new SilaCulinaryEventExpenseLineRepository(_context);
                return _silaCulinaryEventExpenseLine;
            }
        }

        public ISilaCulinaryFinancialExceptionRepository SilaCulinaryFinancialException
        {
            get
            {
                _silaCulinaryFinancialException ??= new SilaCulinaryFinancialExceptionRepository(_context);
                return _silaCulinaryFinancialException;
            }
        }

        public ISilaCulinaryFinancialScenarioRepository SilaCulinaryFinancialScenario
        {
            get
            {
                _silaCulinaryFinancialScenario ??= new SilaCulinaryFinancialScenarioRepository(_context);
                return _silaCulinaryFinancialScenario;
            }
        }

        public ISilaCulinaryAnalyticsConfigRepository SilaCulinaryAnalyticsConfig
        {
            get
            {
                _silaCulinaryAnalyticsConfig ??= new SilaCulinaryAnalyticsConfigRepository(_context);
                return _silaCulinaryAnalyticsConfig;
            }
        }

        public ISilaCulinarySimulationRepository SilaCulinarySimulation
        {
            get
            {
                _silaCulinarySimulation ??= new SilaCulinarySimulationRepository(_context);
                return _silaCulinarySimulation;
            }
        }

        public ISilaCulinaryOptimizationJobRepository SilaCulinaryOptimizationJob
        {
            get
            {
                _silaCulinaryOptimizationJob ??= new SilaCulinaryOptimizationJobRepository(_context);
                return _silaCulinaryOptimizationJob;
            }
        }

        public ISilaCulinaryRecommendationRepository SilaCulinaryRecommendation
        {
            get
            {
                _silaCulinaryRecommendation ??= new SilaCulinaryRecommendationRepository(_context);
                return _silaCulinaryRecommendation;
            }
        }

        public ISilaCulinaryWasteRecordRepository SilaCulinaryWasteRecord
        {
            get
            {
                _silaCulinaryWasteRecord ??= new SilaCulinaryWasteRecordRepository(_context);
                return _silaCulinaryWasteRecord;
            }
        }

        public ISilaCulinaryAnalyticsAuditRepository SilaCulinaryAnalyticsAudit
        {
            get
            {
                _silaCulinaryAnalyticsAudit ??= new SilaCulinaryAnalyticsAuditRepository(_context);
                return _silaCulinaryAnalyticsAudit;
            }
        }

        public ISilaCulinaryKitchenRepository SilaCulinaryKitchen { get => _silaCulinaryKitchen ??= new SilaCulinaryKitchenRepository(_context); }
        public ISilaCulinaryWorkstationRepository SilaCulinaryWorkstation { get => _silaCulinaryWorkstation ??= new SilaCulinaryWorkstationRepository(_context); }
        public ISilaCulinaryEquipmentRepository SilaCulinaryEquipment { get => _silaCulinaryEquipment ??= new SilaCulinaryEquipmentRepository(_context); }
        public ISilaCulinaryStaffAssignmentRepository SilaCulinaryStaffAssignment { get => _silaCulinaryStaffAssignment ??= new SilaCulinaryStaffAssignmentRepository(_context); }
        public ISilaCulinaryProductionDemandRepository SilaCulinaryProductionDemand { get => _silaCulinaryProductionDemand ??= new SilaCulinaryProductionDemandRepository(_context); }
        public ISilaCulinaryProductionPlanRepository SilaCulinaryProductionPlan { get => _silaCulinaryProductionPlan ??= new SilaCulinaryProductionPlanRepository(_context); }
        public ISilaCulinaryProductionPlanLineRepository SilaCulinaryProductionPlanLine { get => _silaCulinaryProductionPlanLine ??= new SilaCulinaryProductionPlanLineRepository(_context); }
        public ISilaCulinaryProductionPlanVersionRepository SilaCulinaryProductionPlanVersion { get => _silaCulinaryProductionPlanVersion ??= new SilaCulinaryProductionPlanVersionRepository(_context); }
        public ISilaCulinaryProductionOrderRepository SilaCulinaryProductionOrder { get => _silaCulinaryProductionOrder ??= new SilaCulinaryProductionOrderRepository(_context); }
        public ISilaCulinaryProductionOrderIngredientRepository SilaCulinaryProductionOrderIngredient { get => _silaCulinaryProductionOrderIngredient ??= new SilaCulinaryProductionOrderIngredientRepository(_context); }
        public ISilaCulinaryProductionBatchRepository SilaCulinaryProductionBatch { get => _silaCulinaryProductionBatch ??= new SilaCulinaryProductionBatchRepository(_context); }
        public ISilaCulinaryProductionTaskRepository SilaCulinaryProductionTask { get => _silaCulinaryProductionTask ??= new SilaCulinaryProductionTaskRepository(_context); }
        public ISilaCulinaryProductionPickingLineRepository SilaCulinaryProductionPickingLine { get => _silaCulinaryProductionPickingLine ??= new SilaCulinaryProductionPickingLineRepository(_context); }
        public ISilaCulinaryProductionMaterialIssueRefRepository SilaCulinaryProductionMaterialIssueRef { get => _silaCulinaryProductionMaterialIssueRef ??= new SilaCulinaryProductionMaterialIssueRefRepository(_context); }
        public ISilaCulinaryProductionQualityCheckpointRepository SilaCulinaryProductionQualityCheckpoint { get => _silaCulinaryProductionQualityCheckpoint ??= new SilaCulinaryProductionQualityCheckpointRepository(_context); }
        public ISilaCulinaryProductionQualityResultRepository SilaCulinaryProductionQualityResult { get => _silaCulinaryProductionQualityResult ??= new SilaCulinaryProductionQualityResultRepository(_context); }
        public ISilaCulinaryProductionExceptionRepository SilaCulinaryProductionException { get => _silaCulinaryProductionException ??= new SilaCulinaryProductionExceptionRepository(_context); }
        public ISilaCulinaryProductionDispatchRepository SilaCulinaryProductionDispatch { get => _silaCulinaryProductionDispatch ??= new SilaCulinaryProductionDispatchRepository(_context); }
        public ISilaCulinaryProductionAuditRepository SilaCulinaryProductionAudit { get => _silaCulinaryProductionAudit ??= new SilaCulinaryProductionAuditRepository(_context); }
        public ISilaCulinaryReconciliationConfigRepository SilaCulinaryReconciliationConfig { get => _silaCulinaryReconciliationConfig ??= new SilaCulinaryReconciliationConfigRepository(_context); }
        public ISilaCulinaryProductionConsumptionRepository SilaCulinaryProductionConsumption { get => _silaCulinaryProductionConsumption ??= new SilaCulinaryProductionConsumptionRepository(_context); }
        public ISilaCulinaryAdditionalMaterialRequestRepository SilaCulinaryAdditionalMaterialRequest { get => _silaCulinaryAdditionalMaterialRequest ??= new SilaCulinaryAdditionalMaterialRequestRepository(_context); }
        public ISilaCulinaryMaterialReturnRepository SilaCulinaryMaterialReturn { get => _silaCulinaryMaterialReturn ??= new SilaCulinaryMaterialReturnRepository(_context); }
        public ISilaCulinaryMaterialIssueReversalRepository SilaCulinaryMaterialIssueReversal { get => _silaCulinaryMaterialIssueReversal ??= new SilaCulinaryMaterialIssueReversalRepository(_context); }
        public ISilaCulinaryWasteEventRepository SilaCulinaryWasteEvent { get => _silaCulinaryWasteEvent ??= new SilaCulinaryWasteEventRepository(_context); }
        public ISilaCulinaryFoodLeftoverRepository SilaCulinaryFoodLeftover { get => _silaCulinaryFoodLeftover ??= new SilaCulinaryFoodLeftoverRepository(_context); }
        public ISilaCulinaryWasteDisposalRepository SilaCulinaryWasteDisposal { get => _silaCulinaryWasteDisposal ??= new SilaCulinaryWasteDisposalRepository(_context); }
        public ISilaCulinaryProductionOutputConfirmationRepository SilaCulinaryProductionOutputConfirmation { get => _silaCulinaryProductionOutputConfirmation ??= new SilaCulinaryProductionOutputConfirmationRepository(_context); }
        public ISilaCulinaryPortionSampleRepository SilaCulinaryPortionSample { get => _silaCulinaryPortionSample ??= new SilaCulinaryPortionSampleRepository(_context); }
        public ISilaCulinaryProductionReconciliationRepository SilaCulinaryProductionReconciliation { get => _silaCulinaryProductionReconciliation ??= new SilaCulinaryProductionReconciliationRepository(_context); }
        public ISilaCulinaryProductionReconciliationLineRepository SilaCulinaryProductionReconciliationLine { get => _silaCulinaryProductionReconciliationLine ??= new SilaCulinaryProductionReconciliationLineRepository(_context); }
        public ISilaCulinaryLaborAllocationRepository SilaCulinaryLaborAllocation { get => _silaCulinaryLaborAllocation ??= new SilaCulinaryLaborAllocationRepository(_context); }
        public ISilaCulinaryCentralKitchenAllocationRepository SilaCulinaryCentralKitchenAllocation { get => _silaCulinaryCentralKitchenAllocation ??= new SilaCulinaryCentralKitchenAllocationRepository(_context); }
        public ISilaCulinaryBuffetReconciliationRepository SilaCulinaryBuffetReconciliation { get => _silaCulinaryBuffetReconciliation ??= new SilaCulinaryBuffetReconciliationRepository(_context); }
        public ISilaCulinaryEventClosureRepository SilaCulinaryEventClosure { get => _silaCulinaryEventClosure ??= new SilaCulinaryEventClosureRepository(_context); }
        public ISilaCulinaryErpReconciliationRefRepository SilaCulinaryErpReconciliationRef { get => _silaCulinaryErpReconciliationRef ??= new SilaCulinaryErpReconciliationRefRepository(_context); }
        public ISilaCulinaryHistoricalLearningSnapshotRepository SilaCulinaryHistoricalLearningSnapshot { get => _silaCulinaryHistoricalLearningSnapshot ??= new SilaCulinaryHistoricalLearningSnapshotRepository(_context); }
        public ISilaCulinaryReconciliationAuditRepository SilaCulinaryReconciliationAudit { get => _silaCulinaryReconciliationAudit ??= new SilaCulinaryReconciliationAuditRepository(_context); }

        public bool Save()
        {
            _context.OnBeforeSaving(_userIdentityService.GetCurrentUser());
            _context.SaveChanges();
            return true;
        }

        public async Task<bool> SaveAsync()
        {
            _context.OnBeforeSaving(_userIdentityService.GetCurrentUser());
            await _context.SaveChangesAsync();
            return true;
        }
    }
}
