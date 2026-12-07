using Buyer.Application.Features.Shared;
using Buyer.Domain.Dtos;
using Buyer.Domain.Entities;
using Buyer.Infrastructure.Contracts.IRepository;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SharedKernel.ExceptionHandler;
using SharedKernel.LoggerServices;

namespace Buyer.Application.Features.Commands.SilaIngredientSwap
{
    public class GetSilaSwapIngredientsQuery : IRequest<List<SilaSwapIngredientLineDto>>
    {
        public Guid OrganizationId { get; set; }
        public Guid RecipeId { get; set; }
        public Guid? PropertyId { get; set; }
        public Guid? LocationId { get; set; }
    }

    public class RecommendSilaIngredientSwapQuery : IRequest<List<SilaSwapRecommendationDto>>
    {
        public Guid OrganizationId { get; set; }
        public SilaSwapRecommendRequestDto Request { get; set; } = new();
    }

    public class PreviewSilaIngredientSwapQuery : IRequest<SilaSwapPreviewDto>
    {
        public Guid OrganizationId { get; set; }
        public SilaSwapPreviewRequestDto Request { get; set; } = new();
    }

    public class ApplySilaIngredientSwapCommand : IRequest<SilaSwapApplyResultDto>
    {
        public Guid OrganizationId { get; set; }
        public Guid UserId { get; set; }
        public Guid RoleId { get; set; }
        public SilaSwapPreviewRequestDto Request { get; set; } = new();
    }

    public class PreviewSilaBulkIngredientSwapQuery : IRequest<SilaBulkSwapPreviewDto>
    {
        public Guid OrganizationId { get; set; }
        public SilaBulkSwapRequestDto Request { get; set; } = new();
    }

    public class ApplySilaBulkIngredientSwapCommand : IRequest<SilaBulkSwapApplyResultDto>
    {
        public Guid OrganizationId { get; set; }
        public Guid UserId { get; set; }
        public Guid RoleId { get; set; }
        public SilaBulkSwapRequestDto Request { get; set; } = new();
    }

    public class GetSilaSwapHistoryQuery : IRequest<List<SilaSwapHistoryItemDto>>
    {
        public Guid OrganizationId { get; set; }
        public Guid? RecipeId { get; set; }
        public int Limit { get; set; } = 50;
    }

    public class GetSilaIngredientIntelligenceQuery : IRequest<SilaIngredientIntelligenceDto>
    {
        public Guid OrganizationId { get; set; }
        public Guid UserId { get; set; }
        public Guid RoleId { get; set; }
    }

    public class ListSilaApprovedSubstitutionsQuery : IRequest<List<SilaApprovedSubstitutionDto>>
    {
        public Guid OrganizationId { get; set; }
        public Guid? OriginalMaterialId { get; set; }
    }

    public class UpsertSilaApprovedSubstitutionCommand : IRequest<SilaApprovedSubstitutionDto>
    {
        public Guid OrganizationId { get; set; }
        public Guid UserId { get; set; }
        public Guid? Id { get; set; }
        public SilaApprovedSubstitutionWriteDto Request { get; set; } = new();
    }

    public class DeleteSilaApprovedSubstitutionCommand : IRequest<Unit>
    {
        public Guid OrganizationId { get; set; }
        public Guid Id { get; set; }
    }

    public class GetSilaLocationSwapSettingsQuery : IRequest<SilaLocationSwapSettingsDto>
    {
        public Guid OrganizationId { get; set; }
        public Guid? LocationId { get; set; }
    }

    public class UpsertSilaLocationSwapSettingsCommand : IRequest<SilaLocationSwapSettingsDto>
    {
        public Guid OrganizationId { get; set; }
        public SilaLocationSwapSettingsDto Request { get; set; } = new();
    }

    public class ConfirmSilaProactiveSwapCommand : IRequest<SilaSwapApplyResultDto>
    {
        public Guid OrganizationId { get; set; }
        public Guid UserId { get; set; }
        public Guid RoleId { get; set; }
        public Guid ProposalId { get; set; }
        public Guid? SubstituteMaterialId { get; set; }
        public decimal? Quantity { get; set; }
        public string? Uom { get; set; }
        public string Scope { get; set; } = SilaIngredientSwapEngine.SCOPE_PERMANENT;
    }

    public class GetSilaSwapIngredientsHandler : IRequestHandler<GetSilaSwapIngredientsQuery, List<SilaSwapIngredientLineDto>>
    {
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;
        public GetSilaSwapIngredientsHandler(IRepositoryWrapper repository, ILoggerManager logger) { _repository = repository; _logger = logger; }
        public async Task<List<SilaSwapIngredientLineDto>> Handle(GetSilaSwapIngredientsQuery request, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            Guid? propertyId = request.PropertyId;
            if (propertyId == null && request.LocationId != null)
            {
                InventoryLocation? loc = await _repository.InventoryLocation.FindFirstByConditionAsync(x => x.Id == request.LocationId && x.BuyerId == buyer.Id);
                propertyId = loc?.PropertyId;
            }
            return await SilaIngredientSwapEngine.GetRecipeIngredientsAsync(_repository, _logger, buyer.Id, request.RecipeId, propertyId, cancellationToken);
        }
    }

    public class RecommendSilaIngredientSwapHandler : IRequestHandler<RecommendSilaIngredientSwapQuery, List<SilaSwapRecommendationDto>>
    {
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;
        public RecommendSilaIngredientSwapHandler(IRepositoryWrapper repository, ILoggerManager logger) { _repository = repository; _logger = logger; }
        public async Task<List<SilaSwapRecommendationDto>> Handle(RecommendSilaIngredientSwapQuery request, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            return await SilaIngredientSwapEngine.RecommendAsync(_repository, _logger, buyer.Id, request.Request, cancellationToken);
        }
    }

    public class PreviewSilaIngredientSwapHandler : IRequestHandler<PreviewSilaIngredientSwapQuery, SilaSwapPreviewDto>
    {
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;
        public PreviewSilaIngredientSwapHandler(IRepositoryWrapper repository, ILoggerManager logger) { _repository = repository; _logger = logger; }
        public async Task<SilaSwapPreviewDto> Handle(PreviewSilaIngredientSwapQuery request, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            return await SilaIngredientSwapEngine.PreviewAsync(_repository, _logger, buyer.Id, request.Request, cancellationToken);
        }
    }

    public class ApplySilaIngredientSwapHandler : IRequestHandler<ApplySilaIngredientSwapCommand, SilaSwapApplyResultDto>
    {
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;
        private readonly IMediator _mediator;
        public ApplySilaIngredientSwapHandler(IRepositoryWrapper repository, ILoggerManager logger, IMediator mediator)
        { _repository = repository; _logger = logger; _mediator = mediator; }
        public async Task<SilaSwapApplyResultDto> Handle(ApplySilaIngredientSwapCommand request, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            return await SilaIngredientSwapEngine.ApplyAsync(_repository, _logger, _mediator, request.OrganizationId, buyer.Id, request.UserId, request.RoleId, request.Request, cancellationToken);
        }
    }

    public class PreviewSilaBulkIngredientSwapHandler : IRequestHandler<PreviewSilaBulkIngredientSwapQuery, SilaBulkSwapPreviewDto>
    {
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;
        public PreviewSilaBulkIngredientSwapHandler(IRepositoryWrapper repository, ILoggerManager logger) { _repository = repository; _logger = logger; }
        public async Task<SilaBulkSwapPreviewDto> Handle(PreviewSilaBulkIngredientSwapQuery request, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            return await SilaIngredientSwapEngine.BulkPreviewAsync(_repository, _logger, buyer.Id, request.Request, cancellationToken);
        }
    }

    public class ApplySilaBulkIngredientSwapHandler : IRequestHandler<ApplySilaBulkIngredientSwapCommand, SilaBulkSwapApplyResultDto>
    {
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;
        private readonly IMediator _mediator;
        public ApplySilaBulkIngredientSwapHandler(IRepositoryWrapper repository, ILoggerManager logger, IMediator mediator)
        { _repository = repository; _logger = logger; _mediator = mediator; }
        public async Task<SilaBulkSwapApplyResultDto> Handle(ApplySilaBulkIngredientSwapCommand request, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            return await SilaIngredientSwapEngine.BulkApplyAsync(_repository, _logger, _mediator, request.OrganizationId, buyer.Id, request.UserId, request.RoleId, request.Request, cancellationToken);
        }
    }

    public class GetSilaSwapHistoryHandler : IRequestHandler<GetSilaSwapHistoryQuery, List<SilaSwapHistoryItemDto>>
    {
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;
        public GetSilaSwapHistoryHandler(IRepositoryWrapper repository, ILoggerManager logger) { _repository = repository; _logger = logger; }
        public async Task<List<SilaSwapHistoryItemDto>> Handle(GetSilaSwapHistoryQuery request, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            int limit = Math.Clamp(request.Limit <= 0 ? 50 : request.Limit, 1, 200);
            List<IngredientSwapRecord> rows = await _repository.IngredientSwapRecord
                .FindByCondition(x => x.BuyerId == buyer.Id && x.IsActive && (request.RecipeId == null || x.RecipeId == request.RecipeId))
                .OrderByDescending(x => x.DateCreated)
                .Take(limit)
                .ToListAsync(cancellationToken);
            return await SilaIngredientSwapEngine.ToHistoryItemsAsync(_repository, buyer.Id, rows, cancellationToken);
        }
    }

    public class GetSilaIngredientIntelligenceHandler : IRequestHandler<GetSilaIngredientIntelligenceQuery, SilaIngredientIntelligenceDto>
    {
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;
        public GetSilaIngredientIntelligenceHandler(IRepositoryWrapper repository, ILoggerManager logger) { _repository = repository; _logger = logger; }
        public async Task<SilaIngredientIntelligenceDto> Handle(GetSilaIngredientIntelligenceQuery request, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            return await SilaIngredientSwapEngine.IntelligenceAsync(_repository, _logger, buyer.Id, request.UserId, request.RoleId, cancellationToken);
        }
    }

    public class ListSilaApprovedSubstitutionsHandler : IRequestHandler<ListSilaApprovedSubstitutionsQuery, List<SilaApprovedSubstitutionDto>>
    {
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;
        public ListSilaApprovedSubstitutionsHandler(IRepositoryWrapper repository, ILoggerManager logger) { _repository = repository; _logger = logger; }
        public async Task<List<SilaApprovedSubstitutionDto>> Handle(ListSilaApprovedSubstitutionsQuery request, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            List<ApprovedIngredientSubstitution> rows = await _repository.ApprovedIngredientSubstitution
                .FindByCondition(x => x.BuyerId == buyer.Id && x.IsActive && (request.OriginalMaterialId == null || x.OriginalMaterialId == request.OriginalMaterialId))
                .OrderByDescending(x => x.DateUpdated)
                .Take(200)
                .ToListAsync(cancellationToken);
            List<Guid> materialIds = rows.Select(x => x.OriginalMaterialId).Concat(rows.Select(x => x.ReplacementMaterialId)).Distinct().ToList();
            Dictionary<Guid, ItemBuyerMaster> materials = await _repository.ItemBuyerMaster
                .FindByCondition(x => materialIds.Contains(x.Id)).ToDictionaryAsync(x => x.Id, cancellationToken);
            return rows.Select(row =>
            {
                materials.TryGetValue(row.OriginalMaterialId, out ItemBuyerMaster? original);
                materials.TryGetValue(row.ReplacementMaterialId, out ItemBuyerMaster? replacement);
                return new SilaApprovedSubstitutionDto
                {
                    Id = row.Id,
                    OriginalMaterialId = row.OriginalMaterialId,
                    OriginalCode = original?.MaterialCode,
                    OriginalName = original?.Description,
                    ReplacementMaterialId = row.ReplacementMaterialId,
                    ReplacementCode = replacement?.MaterialCode,
                    ReplacementName = replacement?.Description,
                    Ratio = row.Ratio,
                    ApplicableUom = row.ApplicableUom,
                    RecipeId = row.RecipeId,
                    RecipeCategory = row.RecipeCategory,
                    CookingMethod = row.CookingMethod,
                    PropertyId = row.PropertyId,
                    LocationId = row.LocationId,
                    AllergenValidation = row.AllergenValidation,
                    DietaryValidation = row.DietaryValidation,
                    EffectiveFrom = row.EffectiveFrom,
                    EffectiveTo = row.EffectiveTo,
                    ApprovalStatus = row.ApprovalStatus,
                    Notes = row.Notes
                };
            }).ToList();
        }
    }

    public class UpsertSilaApprovedSubstitutionHandler : IRequestHandler<UpsertSilaApprovedSubstitutionCommand, SilaApprovedSubstitutionDto>
    {
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;
        public UpsertSilaApprovedSubstitutionHandler(IRepositoryWrapper repository, ILoggerManager logger) { _repository = repository; _logger = logger; }
        public async Task<SilaApprovedSubstitutionDto> Handle(UpsertSilaApprovedSubstitutionCommand request, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            SilaApprovedSubstitutionWriteDto body = request.Request;
            if (body.OriginalMaterialId == Guid.Empty || body.ReplacementMaterialId == Guid.Empty || body.OriginalMaterialId == body.ReplacementMaterialId)
            {
                throw new BadRequestCustomException("Original and replacement materials are required and must differ.", "Pick two different materials.");
            }
            if (body.Ratio <= 0)
            {
                throw new BadRequestCustomException("Ratio must be greater than zero.", "Example: 0.8 means 100 g becomes 80 g.");
            }

            ApprovedIngredientSubstitution row;
            if (request.Id != null)
            {
                row = await _repository.ApprovedIngredientSubstitution.FindFirstByConditionAsync(x => x.Id == request.Id && x.BuyerId == buyer.Id && x.IsActive)
                    ?? throw new NotFoundCustomException("Substitution rule not found.", "Refresh and try again.");
            }
            else
            {
                row = new ApprovedIngredientSubstitution { Id = Guid.NewGuid(), BuyerId = buyer.Id, IsActive = true };
                _repository.ApprovedIngredientSubstitution.Create(row);
            }

            row.OriginalMaterialId = body.OriginalMaterialId;
            row.ReplacementMaterialId = body.ReplacementMaterialId;
            row.Ratio = body.Ratio;
            row.ApplicableUom = body.ApplicableUom;
            row.RecipeId = body.RecipeId;
            row.RecipeCategory = body.RecipeCategory;
            row.CookingMethod = body.CookingMethod;
            row.PropertyId = body.PropertyId;
            row.LocationId = body.LocationId;
            row.AllergenValidation = string.IsNullOrWhiteSpace(body.AllergenValidation) ? "UNKNOWN" : body.AllergenValidation.Trim().ToUpperInvariant();
            row.DietaryValidation = string.IsNullOrWhiteSpace(body.DietaryValidation) ? "UNKNOWN" : body.DietaryValidation.Trim().ToUpperInvariant();
            row.EffectiveFrom = body.EffectiveFrom;
            row.EffectiveTo = body.EffectiveTo;
            row.ApprovalStatus = string.IsNullOrWhiteSpace(body.ApprovalStatus) ? "APPROVED" : body.ApprovalStatus.Trim().ToUpperInvariant();
            row.Notes = body.Notes;
            if (request.Id != null) _repository.ApprovedIngredientSubstitution.Update(row);
            await _repository.SaveAsync();

            return (await new ListSilaApprovedSubstitutionsHandler(_repository, _logger).Handle(
                new ListSilaApprovedSubstitutionsQuery { OrganizationId = request.OrganizationId, OriginalMaterialId = row.OriginalMaterialId }, cancellationToken))
                .First(x => x.Id == row.Id);
        }
    }

    public class DeleteSilaApprovedSubstitutionHandler : IRequestHandler<DeleteSilaApprovedSubstitutionCommand, Unit>
    {
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;
        public DeleteSilaApprovedSubstitutionHandler(IRepositoryWrapper repository, ILoggerManager logger) { _repository = repository; _logger = logger; }
        public async Task<Unit> Handle(DeleteSilaApprovedSubstitutionCommand request, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            ApprovedIngredientSubstitution row = await _repository.ApprovedIngredientSubstitution.FindFirstByConditionAsync(
                x => x.Id == request.Id && x.BuyerId == buyer.Id && x.IsActive)
                ?? throw new NotFoundCustomException("Substitution rule not found.", "Refresh and try again.");
            row.IsActive = false;
            row.ApprovalStatus = "INACTIVE";
            _repository.ApprovedIngredientSubstitution.Update(row);
            await _repository.SaveAsync();
            return Unit.Value;
        }
    }

    public class GetSilaLocationSwapSettingsHandler : IRequestHandler<GetSilaLocationSwapSettingsQuery, SilaLocationSwapSettingsDto>
    {
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;
        public GetSilaLocationSwapSettingsHandler(IRepositoryWrapper repository, ILoggerManager logger) { _repository = repository; _logger = logger; }
        public async Task<SilaLocationSwapSettingsDto> Handle(GetSilaLocationSwapSettingsQuery request, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            LocationIngredientSwapSettings? row = await _repository.LocationIngredientSwapSettings.FindFirstByConditionAsync(
                x => x.BuyerId == buyer.Id && x.IsActive && x.LocationId == request.LocationId);
            row ??= await _repository.LocationIngredientSwapSettings.FindFirstByConditionAsync(
                x => x.BuyerId == buyer.Id && x.IsActive && x.LocationId == null);
            if (row == null)
            {
                return new SilaLocationSwapSettingsDto { LocationId = request.LocationId };
            }
            return SwapSettingsMap.MapSettings(row);
        }
    }

    public class UpsertSilaLocationSwapSettingsHandler : IRequestHandler<UpsertSilaLocationSwapSettingsCommand, SilaLocationSwapSettingsDto>
    {
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;
        public UpsertSilaLocationSwapSettingsHandler(IRepositoryWrapper repository, ILoggerManager logger) { _repository = repository; _logger = logger; }
        public async Task<SilaLocationSwapSettingsDto> Handle(UpsertSilaLocationSwapSettingsCommand request, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            SilaLocationSwapSettingsDto body = request.Request;
            LocationIngredientSwapSettings? row = await _repository.LocationIngredientSwapSettings.FindFirstByConditionAsync(
                x => x.BuyerId == buyer.Id && x.IsActive && x.LocationId == body.LocationId);
            bool created = row == null;
            if (row == null)
            {
                row = new LocationIngredientSwapSettings { Id = Guid.NewGuid(), BuyerId = buyer.Id, LocationId = body.LocationId, IsActive = true };
                _repository.LocationIngredientSwapSettings.Create(row);
            }
            row.AiIngredientSwapEnabled = body.AiIngredientSwapEnabled;
            row.TemporarySubstitutionEnabled = body.TemporarySubstitutionEnabled;
            row.LocationSpecificSwapEnabled = body.LocationSpecificSwapEnabled;
            row.PermanentSwapEnabled = body.PermanentSwapEnabled;
            row.ApprovedSubstitutesOnly = body.ApprovedSubstitutesOnly;
            row.RecipeApprovalRequired = body.RecipeApprovalRequired;
            row.DefaultReplacementScope = string.IsNullOrWhiteSpace(body.DefaultReplacementScope) ? "TEMPORARY" : body.DefaultReplacementScope.Trim().ToUpperInvariant();
            row.LowStockAlerts = body.LowStockAlerts;
            row.ZeroStockAlerts = body.ZeroStockAlerts;
            row.PredictedShortageAlerts = body.PredictedShortageAlerts;
            row.IngredientSwapRecommendations = body.IngredientSwapRecommendations;
            row.ConsolidatedStockAlerts = body.ConsolidatedStockAlerts;
            row.NotificationFrequencyMinutes = body.NotificationFrequencyMinutes <= 0 ? 30 : body.NotificationFrequencyMinutes;
            row.ResponsibleRoles = body.ResponsibleRoles;
            row.EscalationRules = body.EscalationRules;
            if (!created) _repository.LocationIngredientSwapSettings.Update(row);
            await _repository.SaveAsync();
            return SwapSettingsMap.MapSettings(row);
        }
    }

    public class ConfirmSilaProactiveSwapHandler : IRequestHandler<ConfirmSilaProactiveSwapCommand, SilaSwapApplyResultDto>
    {
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;
        private readonly IMediator _mediator;
        public ConfirmSilaProactiveSwapHandler(IRepositoryWrapper repository, ILoggerManager logger, IMediator mediator)
        { _repository = repository; _logger = logger; _mediator = mediator; }
        public async Task<SilaSwapApplyResultDto> Handle(ConfirmSilaProactiveSwapCommand request, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            RecipeSubstitutionProposal proposal = await SilaSubstitutionRules.GetProposalAsync(
                _repository, _logger, buyer.Id, request.UserId, request.RoleId, request.ProposalId, cancellationToken);
            SilaSubstitutionRules.EnsureOpen(_logger, proposal);

            // Idempotency: if a swap already exists for this proposal, return it.
            IngredientSwapRecord? existing = await _repository.IngredientSwapRecord.FindFirstByConditionAsync(
                x => x.BuyerId == buyer.Id && x.IsActive && x.ProposalId == proposal.Id);
            if (existing != null)
            {
                List<SilaSwapHistoryItemDto> hist = await SilaIngredientSwapEngine.ToHistoryItemsAsync(_repository, buyer.Id, new List<IngredientSwapRecord> { existing }, cancellationToken);
                throw new ConflictCustomException(
                    $"Already submitted for approval ({existing.SwapNumber}).",
                    hist.FirstOrDefault()?.RecipeName ?? "Another authorized user already confirmed this recommendation.");
            }

            return await SilaIngredientSwapEngine.ApplyAsync(_repository, _logger, _mediator, request.OrganizationId, buyer.Id, request.UserId, request.RoleId,
                new SilaSwapPreviewRequestDto
                {
                    RecipeId = proposal.RecipeId,
                    OriginalMaterialId = proposal.IngredientMaterialId,
                    ReplacementMaterialId = request.SubstituteMaterialId ?? proposal.SuggestedMaterialId,
                    ReplacementQuantity = request.Quantity,
                    ReplacementUom = request.Uom,
                    LocationId = proposal.LocationId,
                    Scope = request.Scope,
                    SubmitForApproval = true,
                    Reason = proposal.Reason,
                    FromAiRecommendation = true,
                    ProposalId = proposal.Id,
                    RecommendationMode = "APPROVED_SUBSTITUTE"
                }, cancellationToken);
        }
    }

    file static class SwapSettingsMap
    {
        public static SilaLocationSwapSettingsDto MapSettings(LocationIngredientSwapSettings row) => new()
        {
            Id = row.Id,
            LocationId = row.LocationId,
            AiIngredientSwapEnabled = row.AiIngredientSwapEnabled,
            TemporarySubstitutionEnabled = row.TemporarySubstitutionEnabled,
            LocationSpecificSwapEnabled = row.LocationSpecificSwapEnabled,
            PermanentSwapEnabled = row.PermanentSwapEnabled,
            ApprovedSubstitutesOnly = row.ApprovedSubstitutesOnly,
            RecipeApprovalRequired = row.RecipeApprovalRequired,
            DefaultReplacementScope = row.DefaultReplacementScope,
            LowStockAlerts = row.LowStockAlerts,
            ZeroStockAlerts = row.ZeroStockAlerts,
            PredictedShortageAlerts = row.PredictedShortageAlerts,
            IngredientSwapRecommendations = row.IngredientSwapRecommendations,
            ConsolidatedStockAlerts = row.ConsolidatedStockAlerts,
            NotificationFrequencyMinutes = row.NotificationFrequencyMinutes,
            ResponsibleRoles = row.ResponsibleRoles,
            EscalationRules = row.EscalationRules
        };
    }
}
