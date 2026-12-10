using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;
using Buyer.Domain.Common;
using Buyer.Domain.Dtos;
using Buyer.Domain.Entities;
using Buyer.Infrastructure.Contracts.IRepository;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using SharedKernel.ExceptionHandler;
using SharedKernel.Integration.Services;
using SharedKernel.LoggerServices;

namespace Buyer.Application.Features.Shared
{
    public interface ISilaCulinaryRecipeService
    {
        Task<CulinaryPlannerContextDto> GetContextAsync(
            Guid organizationId, Guid userId, Guid roleId, Guid? locationId, CancellationToken cancellationToken);

        Task<CulinaryRecipeDraftDetailDto> GenerateAsync(
            Guid organizationId, Guid userId, Guid roleId, string actorName,
            CulinaryGenerateRecipeRequestDto request, CancellationToken cancellationToken);

        Task<CulinaryRefineResponseDto> RefineAsync(
            Guid organizationId, Guid userId, Guid roleId, Guid? draftId,
            CulinaryRefineRequestDto request, CancellationToken cancellationToken);

        Task<CulinaryRefineResponseDto> RegenerateSectionAsync(
            Guid organizationId, Guid userId, Guid roleId, Guid? draftId,
            CulinaryRegenerateSectionRequestDto request, CancellationToken cancellationToken);

        Task<CulinaryScaleV2ResultDto> ScaleV2Async(
            Guid organizationId, Guid userId, Guid? draftId,
            CulinaryScaleV2RequestDto request, CancellationToken cancellationToken);

        Task<CulinaryDocumentExtractDto> ExtractDocumentAsync(
            Guid organizationId, Guid userId, IFormFile file, CancellationToken cancellationToken);

        Task<CulinaryDishImagePreparedDto> PrepareDishImageAsync(
            Guid organizationId, Guid userId, IFormFile file, CancellationToken cancellationToken);

        Task<CulinaryDishCoverDto> GenerateDishCoverAsync(
            Guid organizationId, Guid userId, Guid roleId, CulinaryGenerateDishCoverRequestDto request, CancellationToken cancellationToken);

        Task<CulinaryDishNameSuggestResponseDto> SuggestDishNamesAsync(
            Guid organizationId, Guid userId, Guid roleId, CulinaryDishNameSuggestRequestDto request, CancellationToken cancellationToken);

        Task CancelGenerationAsync(
            Guid organizationId, Guid userId, string generationReference, CancellationToken cancellationToken);

        Task<List<CulinaryRecipeDraftSummaryDto>> ListDraftsAsync(
            Guid organizationId, Guid userId, Guid roleId, string? status, string? search, CancellationToken cancellationToken);

        Task<CulinaryRecipeDraftDetailDto> GetDraftAsync(
            Guid organizationId, Guid userId, Guid roleId, Guid draftId, CancellationToken cancellationToken);

        Task<CulinaryRecipeDraftDetailDto> SaveDraftAsync(
            Guid organizationId, Guid userId, Guid roleId, string actorName, Guid draftId,
            CulinarySaveDraftRequestDto request, CancellationToken cancellationToken);

        Task<CulinaryRecipeDraftDetailDto> CreateManualDraftAsync(
            Guid organizationId, Guid userId, Guid roleId, string actorName,
            CulinaryCreateManualDraftRequestDto request, CancellationToken cancellationToken);

        Task<CulinaryRecipeDraftDetailDto> DuplicateDraftAsync(
            Guid organizationId, Guid userId, Guid roleId, string actorName, Guid draftId, CancellationToken cancellationToken);

        Task<CulinaryRecipeDraftDetailDto> RestoreRevisionAsync(
            Guid organizationId, Guid userId, Guid roleId, string actorName, Guid draftId, int revisionNumber, CancellationToken cancellationToken);

        Task<CulinaryRecipeDraftDetailDto> CancelDraftAsync(
            Guid organizationId, Guid userId, Guid roleId, string actorName, Guid draftId, CancellationToken cancellationToken);

        Task DeleteDraftAsync(
            Guid organizationId, Guid userId, Guid roleId, string actorName, Guid draftId, CancellationToken cancellationToken);

        Task<(byte[] Content, string ContentType, string FileName)> ExportDraftAsync(
            Guid organizationId, Guid userId, Guid roleId, Guid draftId, string format, CancellationToken cancellationToken);
    }

    public class SilaCulinaryRecipeService : ISilaCulinaryRecipeService
    {
        // Culinary engine (Pydantic Decimal) emits numeric fields as JSON strings; allow round-trip.
        private static readonly JsonSerializerOptions SnakeJson = new()
        {
            PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower,
            DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
            PropertyNameCaseInsensitive = true,
            NumberHandling = JsonNumberHandling.AllowReadingFromString
        };

        private static readonly JsonSerializerOptions CamelJson = new()
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
            PropertyNameCaseInsensitive = true,
            NumberHandling = JsonNumberHandling.AllowReadingFromString
        };

        private static readonly Regex SecretPattern = new(
            @"(AIza[0-9A-Za-z\-_]{12,}|sk-ant-[0-9A-Za-z\-_]{10,}|Bearer\s+[0-9A-Za-z\-_\.]{12,})",
            RegexOptions.IgnoreCase | RegexOptions.Compiled);

        private readonly IRepositoryWrapper _repository;
        private readonly IHttpClientFactory _httpClientFactory;
        private readonly IIntegrationCredentialProtector _protector;
        private readonly IConfiguration _configuration;
        private readonly ILoggerManager _logger;

        public SilaCulinaryRecipeService(
            IRepositoryWrapper repository,
            IHttpClientFactory httpClientFactory,
            IIntegrationCredentialProtector protector,
            IConfiguration configuration,
            ILoggerManager logger)
        {
            _repository = repository;
            _httpClientFactory = httpClientFactory;
            _protector = protector;
            _configuration = configuration;
            _logger = logger;
        }

        public async Task<CulinaryPlannerContextDto> GetContextAsync(
            Guid organizationId, Guid userId, Guid roleId, Guid? locationId, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, organizationId);
            SilaCulinaryAiConfiguration? cfgEntity = await _repository.SilaCulinaryAiConfiguration
                .FindFirstByConditionAsync(x => x.BuyerId == buyer.Id && x.IsActive);
            SilaCulinaryAiConfiguration cfg = cfgEntity ?? SilaCulinaryAiSettings.CreateDefault(buyer.Id);

            List<Guid> allowedLocationIds = await SilaAccess.GetLocationIdsAsync(_repository, buyer.Id, userId, roleId, cancellationToken);
            List<InventoryLocation> locations = await _repository.InventoryLocation
                .FindByCondition(x => x.BuyerId == buyer.Id && x.IsActive && allowedLocationIds.Contains(x.Id))
                .OrderBy(x => x.LocationName)
                .ToListAsync(cancellationToken);

            Dictionary<Guid, string> outlets = await _repository.BuyerOutlet
                .FindByCondition(x => x.BuyerId == buyer.Id && x.IsActive)
                .ToDictionaryAsync(x => x.Id, x => x.OutletName, cancellationToken);

            List<Recipe> existingRecipes = await _repository.Recipe
                .FindByCondition(x => x.BuyerId == buyer.Id && x.IsActive && x.Status == Common.SILA_RECIPE_APPROVED)
                .OrderBy(x => x.Name)
                .Take(50)
                .ToListAsync(cancellationToken);

            List<CulinaryAvailableStockItemDto> availableStock = new();
            if (locationId.HasValue)
            {
                await SilaAccess.EnsureLocationAccessAsync(_repository, _logger, buyer.Id, userId, roleId, locationId.Value, cancellationToken);
                availableStock = await LoadBoundedStockAsync(buyer.Id, locationId.Value, 40, cancellationToken);
            }

            return new CulinaryPlannerContextDto
            {
                CanSelectProvider = CanUserSelectProvider(roleId),
                OperatingMode = cfg.OperatingMode,
                EnabledProviders = GetEnabledProviders(cfg),
                AllowExternalAi = cfg.AllowExternalAi,
                PromptVersion = SilaCulinaryAiSettings.PROMPT_VERSION_V1,
                Currency = string.IsNullOrWhiteSpace(buyer.Currency) ? "AED" : buyer.Currency,
                Locations = locations.Select(l => new CulinaryLocationContextDto
                {
                    LocationId = l.Id,
                    PropertyId = l.PropertyId,
                    LocationCode = l.LocationCode,
                    LocationName = l.LocationName,
                    LocationType = l.LocationType,
                    OutletId = l.OutletId,
                    OutletName = l.OutletId.HasValue && outlets.TryGetValue(l.OutletId.Value, out string? oName) ? oName : null
                }).ToList(),
                ExistingRecipes = existingRecipes.Select(r => new CulinaryExistingRecipeRefDto
                {
                    RecipeId = r.Id,
                    RecipeCode = r.RecipeCode,
                    Name = r.Name,
                    Category = r.Category,
                    ServingQty = r.ServingQty,
                    ServingUom = r.ServingUom,
                    Status = r.Status,
                    Version = r.Version
                }).ToList(),
                AvailableStock = availableStock
            };
        }

        public async Task<CulinaryRecipeDraftDetailDto> GenerateAsync(
            Guid organizationId, Guid userId, Guid roleId, string actorName,
            CulinaryGenerateRecipeRequestDto request, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, organizationId);
            SilaCulinaryAiConfiguration cfg = await GetEffectiveConfigAsync(buyer.Id);
            EnsurePhase1AEnabled(cfg);
            ValidateGenerationRequest(request);
            await EnforceTenantBudgetsAsync(buyer.Id, cfg, cancellationToken);

            SilaCulinaryRecipeDraft? existingDraft = null;
            if (request.DraftId.HasValue)
            {
                existingDraft = await GetAuthorizedDraftAsync(buyer.Id, userId, roleId, request.DraftId.Value, cancellationToken);
            }

            InventoryLocation? selectedLocation = null;
            string? propertyName = null;
            string? outletName = null;
            Guid? primaryLocationId = request.LocationId
                ?? request.LocationIds.FirstOrDefault();
            if (primaryLocationId.HasValue && primaryLocationId.Value != Guid.Empty)
            {
                await SilaAccess.EnsureLocationAccessAsync(_repository, _logger, buyer.Id, userId, roleId, primaryLocationId.Value, cancellationToken);
                selectedLocation = await SilaAccess.GetLocationAsync(_repository, _logger, buyer.Id, primaryLocationId.Value);
                request.LocationId = primaryLocationId;
                BuyerProperty? prop = await _repository.BuyerProperty.FindFirstByConditionAsync(
                    x => x.Id == selectedLocation.PropertyId && x.BuyerId == buyer.Id && x.IsActive);
                propertyName = prop?.PropertyName;
                if (selectedLocation.OutletId.HasValue)
                {
                    BuyerOutlet? outlet = await _repository.BuyerOutlet.FindFirstByConditionAsync(
                        x => x.Id == selectedLocation.OutletId.Value && x.BuyerId == buyer.Id && x.IsActive);
                    outletName = outlet?.OutletName;
                }
            }

            if (request.LocationIds.Count > 1)
            {
                List<string> multiLabels = new();
                foreach (Guid locId in request.LocationIds.Distinct())
                {
                    if (locId == Guid.Empty) continue;
                    await SilaAccess.EnsureLocationAccessAsync(_repository, _logger, buyer.Id, userId, roleId, locId, cancellationToken);
                    InventoryLocation loc = await SilaAccess.GetLocationAsync(_repository, _logger, buyer.Id, locId);
                    multiLabels.Add(string.IsNullOrWhiteSpace(loc.LocationName) ? loc.LocationCode : loc.LocationName);
                }
                if (multiLabels.Count > 0)
                {
                    string multiNote = $"Selected kitchens/outlets: {string.Join(", ", multiLabels)}.";
                    request.AdditionalInstructions = string.IsNullOrWhiteSpace(request.AdditionalInstructions)
                        ? multiNote
                        : $"{request.AdditionalInstructions.Trim()}\n{multiNote}";
                }
            }

            string? existingRecipeSummary = null;
            if (request.SourceRecipeId.HasValue)
            {
                existingRecipeSummary = await BuildExistingRecipeSummaryAsync(buyer.Id, request.SourceRecipeId.Value, cancellationToken);
            }

            List<string> availableIngredientInputs = new(request.IngredientsToInclude ?? new List<string>());
            if (string.Equals(request.GenerationMode, "AVAILABLE_INGREDIENTS", StringComparison.OrdinalIgnoreCase)
                && request.LocationId.HasValue)
            {
                List<CulinaryAvailableStockItemDto> stock = await LoadBoundedStockAsync(buyer.Id, request.LocationId.Value, 30, cancellationToken);
                foreach (CulinaryAvailableStockItemDto s in stock)
                {
                    string entry = $"{s.Description} ({s.OnHandQty:0.##} {s.BaseUom})";
                    if (!availableIngredientInputs.Contains(entry, StringComparer.OrdinalIgnoreCase))
                    {
                        availableIngredientInputs.Add(entry);
                    }
                }
            }

            object providerConfig = BuildProviderConfigPayload(cfg, buyer.Id, request.PreferredProvider, roleId);
            string genRef = string.IsNullOrWhiteSpace(request.GenerationReference)
                ? $"GEN-{DateTime.UtcNow:yyyyMMddHHmmss}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}"
                : request.GenerationReference.Trim();
            string correlationId = Guid.NewGuid().ToString("N");
            string engineMode = MapGenerationModeForEngine(request.GenerationMode);
            string taskName = string.Equals(engineMode, "DOCUMENT", StringComparison.OrdinalIgnoreCase)
                ? "RECIPE_DOCUMENT_INTERPRETATION"
                : string.Equals(engineMode, "DISH_IMAGE", StringComparison.OrdinalIgnoreCase)
                    ? "RECIPE_IMAGE_INTERPRETATION"
                    : "RECIPE_GENERATION";

            AddWorkflowEvent(buyer.Id, Common.SILA_REF_CULINARY_RECIPE_DRAFT, existingDraft?.Id ?? Guid.Empty,
                Common.SILA_AUDIT_CULINARY_RECIPE_REQUESTED,
                $"Mode={engineMode}; GenRef={genRef}; Preferred={request.PreferredProvider ?? "DEFAULT"}", userId);
            AddWorkflowEvent(buyer.Id, Common.SILA_REF_CULINARY_RECIPE_DRAFT, existingDraft?.Id ?? Guid.Empty,
                Common.SILA_AUDIT_CULINARY_RECIPE_STARTED,
                $"GenRef={genRef}; CorrelationId={correlationId}", userId);
            await _repository.SaveAsync();

            List<object> availableIngredientContext = availableIngredientInputs
                .Select(entry => (object)new { description = entry, name = entry })
                .ToList();

            object pythonBody = new
            {
                input = new
                {
                    generation_mode = engineMode,
                    recipe_name = request.RecipeName,
                    recipe_description = request.RecipeDescription,
                    cuisine = request.Cuisine,
                    category = request.Category,
                    recipe_type = MapRecipeTypeForEngine(request.RecipeType),
                    servings = request.Servings,
                    serving_size = request.ServingSize,
                    serving_uom = string.IsNullOrWhiteSpace(request.ServingUom) ? "G" : request.ServingUom,
                    preparation_style = request.PreparationStyle,
                    cooking_method = request.CookingMethod,
                    spice_level = request.SpiceLevel,
                    dietary_preferences = request.DietaryPreferences ?? new List<string>(),
                    ingredients_to_include = availableIngredientInputs,
                    ingredients_to_exclude = request.IngredientsToExclude ?? new List<string>(),
                    allergens_to_avoid = request.AllergensToAvoid ?? new List<string>(),
                    preferred_ingredients = request.PreferredIngredients ?? new List<string>(),
                    target_ingredient_budget = request.TargetIngredientBudget,
                    target_cost_per_serving = request.TargetCostPerServing,
                    target_selling_price = request.TargetSellingPrice,
                    target_food_cost_percent = request.TargetFoodCostPercent,
                    property_name = propertyName,
                    kitchen_name = selectedLocation?.LocationName,
                    outlet_name = outletName,
                    additional_instructions = request.AdditionalInstructions,
                    existing_recipe_context = string.IsNullOrWhiteSpace(existingRecipeSummary)
                        ? null
                        : new { summary = existingRecipeSummary },
                    available_ingredients_context = availableIngredientContext,
                    extracted_document_text = request.ExtractedDocumentText,
                    image_base64 = request.ImageBase64,
                    image_mime_type = request.ImageMimeType,
                    preferred_provider = string.IsNullOrWhiteSpace(request.PreferredProvider) ? null : request.PreferredProvider.Trim().ToUpperInvariant(),
                    currency = string.IsNullOrWhiteSpace(buyer.Currency) ? "AED" : buyer.Currency
                },
                provider_config = providerConfig
            };

            PythonGenerateResponse parsed;
            try
            {
                parsed = await PostCulinaryEngineAsync<PythonGenerateResponse>(
                    $"/v1/recipes/generate?generation_ref={Uri.EscapeDataString(genRef)}",
                    pythonBody,
                    cfg.RequestTimeoutSeconds + 15,
                    cancellationToken);
            }
            catch (Exception ex)
            {
                string sanitized = Truncate(SanitizeMessage(ex.Message), 500);
                _repository.SilaCulinaryAiUsageLog.Create(new SilaCulinaryAiUsageLog
                {
                    Id = Guid.NewGuid(),
                    BuyerId = buyer.Id,
                    DraftId = existingDraft?.Id,
                    DraftReference = existingDraft?.DraftReference,
                    GenerationReference = genRef,
                    CorrelationId = correlationId,
                    Feature = taskName,
                    Provider = request.PreferredProvider ?? cfg.OperatingMode,
                    Model = cfg.OperatingMode == SilaCulinaryAiSettings.MODE_GEMINI ? (cfg.GeminiModel ?? "") :
                            cfg.OperatingMode == SilaCulinaryAiSettings.MODE_CLAUDE ? (cfg.ClaudeModel ?? "") : (cfg.LocalModel ?? ""),
                    Success = false,
                    ErrorCode = "GENERATION_FAILED",
                    SanitizedError = sanitized,
                    ActorUserId = userId,
                    IsActive = true
                });
                AddWorkflowEvent(buyer.Id, Common.SILA_REF_CULINARY_RECIPE_DRAFT, existingDraft?.Id ?? Guid.Empty,
                    Common.SILA_AUDIT_CULINARY_RECIPE_FAILED,
                    $"GenRef={genRef}; Error={sanitized}", userId);
                await _repository.SaveAsync();
                throw new BadRequestCustomException("AI Recipe generation failed.", sanitized);
            }

            CulinaryStructuredRecipePayloadDto recipePayload = parsed.Payload ?? parsed.Recipe
                ?? throw new BadRequestCustomException("AI Recipe generation failed.", "Culinary engine returned an empty recipe payload.");

            // Default dish picture via Culinary Intelligence so Creation Studio opens with a cover.
            if (string.IsNullOrWhiteSpace(recipePayload.Header.CoverImageDataUrl))
            {
                string dishName = string.IsNullOrWhiteSpace(recipePayload.Header.ProposedName)
                    ? request.RecipeName
                    : recipePayload.Header.ProposedName;
                string? dishCuisine = recipePayload.Header.Cuisine ?? request.Cuisine;
                string? dishCategory = recipePayload.Header.Category ?? request.Category;
                string? dishMethod = recipePayload.Header.CookingMethod ?? request.CookingMethod;
                CulinaryDishCoverDto? cover = null;
                try
                {
                    cover = await PostCulinaryEngineAsync<CulinaryDishCoverDto>(
                        "/v1/recipes/generate-dish-cover",
                        new
                        {
                            recipe_name = dishName,
                            cuisine = dishCuisine,
                            category = dishCategory,
                            cooking_method = dishMethod,
                            provider_config = providerConfig
                        },
                        Math.Max(cfg.RequestTimeoutSeconds, 90),
                        cancellationToken);
                }
                catch (Exception coverEx)
                {
                    _logger.LogInfo(
                        $"Culinary engine dish cover unavailable for {dishName}; trying Gemini directly. {coverEx.Message}");
                }

                if (cover == null || string.IsNullOrWhiteSpace(cover.DataUrl) || !IsRealDishPhotoSource(cover.Source))
                {
                    CulinaryDishCoverDto? photo = await TryResolveRealDishPhotoAsync(
                        dishName, dishCuisine, dishCategory, dishMethod, cfg, cancellationToken);
                    if (photo != null && !string.IsNullOrWhiteSpace(photo.DataUrl))
                    {
                        cover = photo;
                    }
                }

                if (cover == null || string.IsNullOrWhiteSpace(cover.DataUrl))
                {
                    cover = BuildDishCoverIllustration(dishName, dishCuisine, dishCategory);
                }

                recipePayload.Header.CoverImageDataUrl = cover.DataUrl;
                recipePayload.Header.CoverImageMime = cover.MimeType;
                recipePayload.Header.CoverImageSource = cover.Source;
            }

            PythonUsage usage = parsed.ResolveUsage();
            string payloadJson = JsonSerializer.Serialize(recipePayload, SnakeJson);
            List<CulinaryValidationWarningDto> parsedWarnings = parsed.ValidationWarnings ?? new List<CulinaryValidationWarningDto>();
            string warningsJson = JsonSerializer.Serialize(parsedWarnings, SnakeJson);
            string validationStatus = parsed.AiMetadata?.ValidationStatus
                ?? parsed.ValidationStatus
                ?? "VALID_WITH_CHEF_REVIEW";

            string providerName = string.IsNullOrWhiteSpace(parsed.AiMetadata?.Provider) ? cfg.OperatingMode : parsed.AiMetadata.Provider;
            string modelName = parsed.AiMetadata?.Model ?? string.Empty;
            string promptVersion = string.IsNullOrWhiteSpace(parsed.AiMetadata?.PromptVersion)
                ? "culinary-recipe-v1.0"
                : parsed.AiMetadata.PromptVersion;
            string generationReference = string.IsNullOrWhiteSpace(parsed.AiMetadata?.GenerationReference)
                ? genRef
                : parsed.AiMetadata.GenerationReference;
            bool usedFallback = parsed.UsedFallback || (parsed.AiMetadata?.UsedFallback ?? false);

            SilaCulinaryRecipeDraft draft;
            if (existingDraft == null)
            {
                draft = new SilaCulinaryRecipeDraft
                {
                    Id = Guid.NewGuid(),
                    BuyerId = buyer.Id,
                    DraftReference = $"AIR-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}",
                    RecipeName = Truncate(recipePayload.Header.ProposedName, 200),
                    GenerationMode = request.GenerationMode,
                    Status = parsedWarnings.Any(w => w.Severity == "ERROR") ? "VALIDATION_REQUIRED" : "GENERATED",
                    PropertyId = selectedLocation?.PropertyId,
                    PropertyName = propertyName,
                    LocationId = selectedLocation?.Id,
                    KitchenName = selectedLocation?.LocationName,
                    OutletId = selectedLocation?.OutletId,
                    OutletName = outletName,
                    SourceRecipeId = request.SourceRecipeId,
                    SourceDocumentName = request.SourceDocumentName,
                    BaseServings = recipePayload.Header.BaseServings > 0 ? recipePayload.Header.BaseServings : request.Servings,
                    IngredientCount = recipePayload.Ingredients.Count,
                    Provider = Truncate(providerName, 30),
                    Model = Truncate(modelName, 200),
                    PromptVersion = Truncate(promptVersion, 80),
                    GenerationReference = Truncate(generationReference, 80),
                    ValidationStatus = Truncate(validationStatus, 40),
                    RevisionNumber = 1,
                    PayloadJson = payloadJson,
                    ValidationWarningsJson = warningsJson,
                    ConversationJson = JsonSerializer.Serialize(new List<CulinaryConversationTurnDto>
                    {
                        new()
                        {
                            Role = "SYSTEM",
                            Message = "Generated with SILA Culinary Intelligence.",
                            Provider = providerName,
                            Model = modelName,
                            TimestampUtc = DateTime.UtcNow
                        }
                    }, CamelJson),
                    TotalInputTokens = usage.InputTokens,
                    TotalOutputTokens = usage.OutputTokens,
                    EstimatedCostUsd = usage.EstimatedCostUsd ?? 0m,
                    CreatedByUserId = userId,
                    CreatedByName = actorName,
                    IsActive = true
                };
                _repository.SilaCulinaryRecipeDraft.Create(draft);
            }
            else
            {
                draft = existingDraft;
                draft.RecipeName = Truncate(recipePayload.Header.ProposedName, 200);
                draft.GenerationMode = request.GenerationMode;
                draft.Status = parsedWarnings.Any(w => w.Severity == "ERROR") ? "VALIDATION_REQUIRED" : "GENERATED";
                draft.BaseServings = recipePayload.Header.BaseServings > 0 ? recipePayload.Header.BaseServings : request.Servings;
                draft.IngredientCount = recipePayload.Ingredients.Count;
                draft.Provider = Truncate(providerName, 30);
                draft.Model = Truncate(modelName, 200);
                draft.PromptVersion = Truncate(promptVersion, 80);
                draft.GenerationReference = Truncate(generationReference, 80);
                draft.ValidationStatus = Truncate(validationStatus, 40);
                draft.RevisionNumber += 1;
                draft.PayloadJson = payloadJson;
                draft.ValidationWarningsJson = warningsJson;
                draft.TotalInputTokens += usage.InputTokens;
                draft.TotalOutputTokens += usage.OutputTokens;
                draft.EstimatedCostUsd += usage.EstimatedCostUsd ?? 0m;
            }

            _repository.SilaCulinaryRecipeRevision.Create(new SilaCulinaryRecipeRevision
            {
                Id = Guid.NewGuid(),
                DraftId = draft.Id,
                BuyerId = buyer.Id,
                RevisionNumber = draft.RevisionNumber,
                ChangeType = "GENERATED",
                ChangeSummary = $"Generated {draft.RecipeName} ({request.GenerationMode}) via SILA Culinary Intelligence.",
                PayloadJson = payloadJson,
                Provider = Truncate(providerName, 30),
                Model = Truncate(modelName, 200),
                ActorUserId = userId,
                ActorName = actorName,
                IsActive = true
            });

            _repository.SilaCulinaryAiUsageLog.Create(new SilaCulinaryAiUsageLog
            {
                Id = Guid.NewGuid(),
                BuyerId = buyer.Id,
                DraftId = draft.Id,
                DraftReference = draft.DraftReference,
                GenerationReference = Truncate(generationReference, 80),
                CorrelationId = correlationId,
                Feature = taskName,
                Provider = Truncate(providerName, 30),
                Model = Truncate(modelName, 200),
                Success = true,
                UsedFallback = usedFallback,
                InputTokens = usage.InputTokens,
                OutputTokens = usage.OutputTokens,
                TotalTokens = usage.TotalTokens > 0 ? usage.TotalTokens : usage.InputTokens + usage.OutputTokens,
                EstimatedCostUsd = usage.EstimatedCostUsd ?? 0m,
                LatencyMs = usage.LatencyMs,
                ValidationRetries = usage.ValidationRetries,
                ActorUserId = userId,
                IsActive = true
            });

            AddWorkflowEvent(buyer.Id, Common.SILA_REF_CULINARY_RECIPE_DRAFT, draft.Id,
                Common.SILA_AUDIT_CULINARY_RECIPE_PROVIDER,
                $"Draft={draft.DraftReference}; Provider={providerName}; Model={modelName}; Fallback={usedFallback}", userId);
            AddWorkflowEvent(buyer.Id, Common.SILA_REF_CULINARY_RECIPE_DRAFT, draft.Id,
                Common.SILA_AUDIT_CULINARY_RECIPE_RECEIVED,
                $"Draft={draft.DraftReference}; Tokens={usage.TotalTokens}; LatencyMs={usage.LatencyMs}", userId);
            AddWorkflowEvent(buyer.Id, Common.SILA_REF_CULINARY_RECIPE_DRAFT, draft.Id,
                Common.SILA_AUDIT_CULINARY_RECIPE_VALIDATED,
                $"Draft={draft.DraftReference}; ValidationStatus={validationStatus}; Warnings={parsedWarnings.Count}", userId);

            await _repository.SaveAsync();
            return await MapDetailDtoAsync(draft, cancellationToken);
        }

        public async Task<CulinaryRefineResponseDto> RefineAsync(
            Guid organizationId, Guid userId, Guid roleId, Guid? draftId,
            CulinaryRefineRequestDto request, CancellationToken cancellationToken)
        {
            if (string.IsNullOrWhiteSpace(request.Instruction) || request.CurrentPayload == null)
            {
                throw new BadRequestCustomException("Invalid refinement request.", "Provide both an instruction and the current recipe draft.");
            }

            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, organizationId);
            SilaCulinaryAiConfiguration cfg = await GetEffectiveConfigAsync(buyer.Id);
            EnsurePhase1AEnabled(cfg);
            await EnforceTenantBudgetsAsync(buyer.Id, cfg, cancellationToken);

            SilaCulinaryRecipeDraft? draft = draftId.HasValue
                ? await GetAuthorizedDraftAsync(buyer.Id, userId, roleId, draftId.Value, cancellationToken)
                : null;

            string genRef = $"REF-{DateTime.UtcNow:yyyyMMddHHmmss}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}";
            string correlationId = Guid.NewGuid().ToString("N");
            object providerConfig = BuildProviderConfigPayload(cfg, buyer.Id, request.PreferredProvider, roleId);

            AddWorkflowEvent(buyer.Id, Common.SILA_REF_CULINARY_RECIPE_DRAFT, draft?.Id ?? Guid.Empty,
                Common.SILA_AUDIT_CULINARY_RECIPE_REFINED,
                $"Refinement requested; Draft={draft?.DraftReference ?? "UNSAVED"}; GenRef={genRef}", userId);

            object pythonBody = new
            {
                instruction = request.Instruction.Trim(),
                current_payload = request.CurrentPayload,
                preferred_provider = string.IsNullOrWhiteSpace(request.PreferredProvider) ? null : request.PreferredProvider.Trim().ToUpperInvariant(),
                provider_config = providerConfig
            };

            PythonRefineResponse parsed;
            try
            {
                parsed = await PostCulinaryEngineAsync<PythonRefineResponse>(
                    "/v1/recipes/refine", pythonBody, cfg.RequestTimeoutSeconds + 15, cancellationToken);
            }
            catch (Exception ex)
            {
                string sanitized = Truncate(SanitizeMessage(ex.Message), 500);
                _repository.SilaCulinaryAiUsageLog.Create(new SilaCulinaryAiUsageLog
                {
                    Id = Guid.NewGuid(),
                    BuyerId = buyer.Id,
                    DraftId = draft?.Id,
                    DraftReference = draft?.DraftReference,
                    GenerationReference = genRef,
                    CorrelationId = correlationId,
                    Feature = "RECIPE_REFINEMENT",
                    Provider = Truncate(request.PreferredProvider ?? cfg.OperatingMode, 30),
                    Model = "",
                    Success = false,
                    ErrorCode = "REFINEMENT_FAILED",
                    SanitizedError = sanitized,
                    ActorUserId = userId,
                    IsActive = true
                });
                await _repository.SaveAsync();
                throw new BadRequestCustomException("Conversational refinement failed.", sanitized);
            }

            CulinaryStructuredRecipePayloadDto proposed = parsed.ProposedPayload ?? parsed.ProposedRecipe
                ?? throw new BadRequestCustomException("Conversational refinement failed.", "Culinary engine returned an empty proposal.");
            PythonUsage refineUsage = parsed.ResolveUsage();
            string refineProvider = string.IsNullOrWhiteSpace(parsed.AiMetadata?.Provider)
                ? (parsed.Provider ?? cfg.OperatingMode)
                : parsed.AiMetadata.Provider;
            string refineModel = parsed.AiMetadata?.Model ?? parsed.Model ?? string.Empty;
            bool refineFallback = parsed.UsedFallback || (parsed.AiMetadata?.UsedFallback ?? false);

            _repository.SilaCulinaryAiUsageLog.Create(new SilaCulinaryAiUsageLog
            {
                Id = Guid.NewGuid(),
                BuyerId = buyer.Id,
                DraftId = draft?.Id,
                DraftReference = draft?.DraftReference,
                GenerationReference = genRef,
                CorrelationId = correlationId,
                Feature = "RECIPE_REFINEMENT",
                Provider = Truncate(refineProvider, 30),
                Model = Truncate(refineModel, 200),
                Success = true,
                UsedFallback = refineFallback,
                InputTokens = refineUsage.InputTokens,
                OutputTokens = refineUsage.OutputTokens,
                TotalTokens = refineUsage.TotalTokens > 0 ? refineUsage.TotalTokens : refineUsage.InputTokens + refineUsage.OutputTokens,
                EstimatedCostUsd = refineUsage.EstimatedCostUsd ?? 0m,
                LatencyMs = refineUsage.LatencyMs,
                ValidationRetries = refineUsage.ValidationRetries,
                ActorUserId = userId,
                IsActive = true
            });
            await _repository.SaveAsync();

            return new CulinaryRefineResponseDto
            {
                ProposedPayload = proposed,
                DiffSummary = parsed.DiffSummary ?? new List<CulinaryRecipeDiffItemDto>(),
                ValidationWarnings = parsed.ValidationWarnings ?? new List<CulinaryValidationWarningDto>(),
                Provider = refineProvider,
                Model = refineModel,
                UsedFallback = refineFallback,
                InputTokens = refineUsage.InputTokens,
                OutputTokens = refineUsage.OutputTokens,
                EstimatedCostUsd = refineUsage.EstimatedCostUsd ?? 0m,
                LatencyMs = refineUsage.LatencyMs,
                SummaryMessage = parsed.SummaryMessage
            };
        }

        public async Task<CulinaryRefineResponseDto> RegenerateSectionAsync(
            Guid organizationId, Guid userId, Guid roleId, Guid? draftId,
            CulinaryRegenerateSectionRequestDto request, CancellationToken cancellationToken)
        {
            if (request.CurrentPayload == null || request.Sections == null || request.Sections.Count == 0)
            {
                throw new BadRequestCustomException("Invalid regeneration request.", "Specify at least one section to regenerate.");
            }

            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, organizationId);
            SilaCulinaryAiConfiguration cfg = await GetEffectiveConfigAsync(buyer.Id);
            EnsurePhase1AEnabled(cfg);
            await EnforceTenantBudgetsAsync(buyer.Id, cfg, cancellationToken);

            SilaCulinaryRecipeDraft? draft = draftId.HasValue
                ? await GetAuthorizedDraftAsync(buyer.Id, userId, roleId, draftId.Value, cancellationToken)
                : null;

            string genRef = $"REG-{DateTime.UtcNow:yyyyMMddHHmmss}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}";
            string correlationId = Guid.NewGuid().ToString("N");
            object providerConfig = BuildProviderConfigPayload(cfg, buyer.Id, request.PreferredProvider, roleId);
            List<string> engineSections = (request.Sections ?? new List<string>())
                .Select(MapRegenSectionForEngine)
                .Where(s => !string.IsNullOrWhiteSpace(s))
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();

            object pythonBody = new
            {
                current_payload = request.CurrentPayload,
                sections = engineSections,
                locked_fields = request.LockedFields ?? new List<string>(),
                locked_ingredient_refs = request.LockedIngredientRefs ?? new List<string>(),
                chef_guidance = request.ChefGuidance ?? string.Empty,
                preferred_provider = string.IsNullOrWhiteSpace(request.PreferredProvider) ? null : request.PreferredProvider.Trim().ToUpperInvariant(),
                provider_config = providerConfig
            };

            PythonGenerateResponse parsed = await PostCulinaryEngineAsync<PythonGenerateResponse>(
                "/v1/recipes/regenerate-section", pythonBody, cfg.RequestTimeoutSeconds + 15, cancellationToken);

            CulinaryStructuredRecipePayloadDto proposed = parsed.Payload ?? parsed.Recipe
                ?? throw new BadRequestCustomException("Selective regeneration failed.", "Culinary engine returned an empty recipe payload.");
            PythonUsage regenUsage = parsed.ResolveUsage();
            string regenProvider = string.IsNullOrWhiteSpace(parsed.AiMetadata?.Provider) ? cfg.OperatingMode : parsed.AiMetadata.Provider;
            string regenModel = parsed.AiMetadata?.Model ?? string.Empty;
            bool regenFallback = parsed.UsedFallback || (parsed.AiMetadata?.UsedFallback ?? false);

            _repository.SilaCulinaryAiUsageLog.Create(new SilaCulinaryAiUsageLog
            {
                Id = Guid.NewGuid(),
                BuyerId = buyer.Id,
                DraftId = draft?.Id,
                DraftReference = draft?.DraftReference,
                GenerationReference = genRef,
                CorrelationId = correlationId,
                Feature = "SELECTIVE_REGENERATION",
                Provider = Truncate(regenProvider, 30),
                Model = Truncate(regenModel, 200),
                Success = true,
                UsedFallback = regenFallback,
                InputTokens = regenUsage.InputTokens,
                OutputTokens = regenUsage.OutputTokens,
                TotalTokens = regenUsage.TotalTokens > 0 ? regenUsage.TotalTokens : regenUsage.InputTokens + regenUsage.OutputTokens,
                EstimatedCostUsd = regenUsage.EstimatedCostUsd ?? 0m,
                LatencyMs = regenUsage.LatencyMs,
                ValidationRetries = regenUsage.ValidationRetries,
                ActorUserId = userId,
                IsActive = true
            });
            AddWorkflowEvent(buyer.Id, Common.SILA_REF_CULINARY_RECIPE_DRAFT, draft?.Id ?? Guid.Empty,
                Common.SILA_AUDIT_CULINARY_RECIPE_REGEN,
                $"Sections={string.Join(",", engineSections)}; Provider={regenProvider}", userId);
            await _repository.SaveAsync();

            return new CulinaryRefineResponseDto
            {
                ProposedPayload = proposed,
                DiffSummary = new List<CulinaryRecipeDiffItemDto>(),
                ValidationWarnings = parsed.ValidationWarnings ?? new List<CulinaryValidationWarningDto>(),
                Provider = regenProvider,
                Model = regenModel,
                UsedFallback = regenFallback,
                InputTokens = regenUsage.InputTokens,
                OutputTokens = regenUsage.OutputTokens,
                EstimatedCostUsd = regenUsage.EstimatedCostUsd ?? 0m,
                LatencyMs = regenUsage.LatencyMs,
                SummaryMessage = $"Regenerated {engineSections.Count} section(s) for chef review."
            };
        }

        public async Task<CulinaryScaleV2ResultDto> ScaleV2Async(
            Guid organizationId, Guid userId, Guid? draftId,
            CulinaryScaleV2RequestDto request, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, organizationId);
            object pythonBody = new
            {
                recipe_name = request.RecipeName,
                base_servings = request.BaseServings,
                target_servings = request.TargetServings,
                base_serving_size = request.BaseServingSize,
                target_serving_size = request.TargetServingSize,
                prep_buffer_percent = request.PrepBufferPercent,
                use_nonlinear_rules = request.UseNonlinearRules,
                ingredients = request.Ingredients
            };

            CulinaryScaleV2ResultDto result = await PostCulinaryEngineAsync<CulinaryScaleV2ResultDto>(
                "/v1/engines/scale-v2", pythonBody, 15, cancellationToken);

            if (draftId.HasValue)
            {
                AddWorkflowEvent(buyer.Id, Common.SILA_REF_CULINARY_RECIPE_DRAFT, draftId.Value,
                    Common.SILA_AUDIT_CULINARY_RECIPE_SCALED,
                    $"Scaled {request.BaseServings} -> {request.TargetServings} servings (size {request.BaseServingSize} -> {request.TargetServingSize})",
                    userId);
                await _repository.SaveAsync();
            }

            return result;
        }

        public async Task<CulinaryDocumentExtractDto> ExtractDocumentAsync(
            Guid organizationId, Guid userId, IFormFile file, CancellationToken cancellationToken)
        {
            if (file == null || file.Length == 0)
            {
                throw new BadRequestCustomException("No recipe document uploaded.", "Upload a PDF, DOCX, XLSX, or TXT file.");
            }
            if (file.Length > 10 * 1024 * 1024)
            {
                throw new BadRequestCustomException("Document too large.", "Maximum allowed document size is 10 MB.");
            }

            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, organizationId);
            HttpClient client = _httpClientFactory.CreateClient(Common.HTTP_CLIENT_CULINARY_ENGINE);
            string url = $"{GetCulinaryEngineBaseUrl()}/v1/recipes/extract-document";

            using MultipartFormDataContent form = new();
            await using Stream stream = file.OpenReadStream();
            using StreamContent sc = new(stream);
            sc.Headers.ContentType = new MediaTypeHeaderValue(string.IsNullOrWhiteSpace(file.ContentType) ? "application/octet-stream" : file.ContentType);
            form.Add(sc, "file", file.FileName);

            using HttpResponseMessage resp = await client.PostAsync(url, form, cancellationToken);
            string raw = await resp.Content.ReadAsStringAsync(cancellationToken);
            if (!resp.IsSuccessStatusCode)
            {
                throw new BadRequestCustomException("Recipe document extraction failed.", ExtractPythonError(raw));
            }

            CulinaryDocumentExtractDto dto = JsonSerializer.Deserialize<CulinaryDocumentExtractDto>(raw, SnakeJson)
                ?? throw new BadRequestCustomException("Recipe document extraction failed.", "Empty extraction response.");

            AddWorkflowEvent(buyer.Id, Common.SILA_REF_CULINARY_RECIPE_DRAFT, Guid.Empty,
                Common.SILA_AUDIT_CULINARY_RECIPE_DOC,
                $"File={Truncate(file.FileName, 120)}; Type={dto.FileType}; Lines={dto.LineCount}", userId);
            await _repository.SaveAsync();
            return dto;
        }

        public async Task<CulinaryDishImagePreparedDto> PrepareDishImageAsync(
            Guid organizationId, Guid userId, IFormFile file, CancellationToken cancellationToken)
        {
            if (file == null || file.Length == 0)
            {
                throw new BadRequestCustomException("No dish photograph uploaded.", "Select a JPG, PNG, or WEBP image.");
            }
            if (file.Length > 8 * 1024 * 1024)
            {
                throw new BadRequestCustomException("Image too large.", "Maximum allowed image size is 8 MB.");
            }

            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, organizationId);
            HttpClient client = _httpClientFactory.CreateClient(Common.HTTP_CLIENT_CULINARY_ENGINE);
            string url = $"{GetCulinaryEngineBaseUrl()}/v1/recipes/prepare-dish-image";

            using MultipartFormDataContent form = new();
            await using Stream stream = file.OpenReadStream();
            using StreamContent sc = new(stream);
            sc.Headers.ContentType = new MediaTypeHeaderValue(string.IsNullOrWhiteSpace(file.ContentType) ? "image/jpeg" : file.ContentType);
            form.Add(sc, "file", file.FileName);

            using HttpResponseMessage resp = await client.PostAsync(url, form, cancellationToken);
            string raw = await resp.Content.ReadAsStringAsync(cancellationToken);
            if (!resp.IsSuccessStatusCode)
            {
                throw new BadRequestCustomException("Dish image validation failed.", ExtractPythonError(raw));
            }

            CulinaryDishImagePreparedDto dto = JsonSerializer.Deserialize<CulinaryDishImagePreparedDto>(raw, SnakeJson)
                ?? throw new BadRequestCustomException("Dish image validation failed.", "Empty image validation response.");

            AddWorkflowEvent(buyer.Id, Common.SILA_REF_CULINARY_RECIPE_DRAFT, Guid.Empty,
                Common.SILA_AUDIT_CULINARY_RECIPE_IMAGE,
                $"Image={Truncate(file.FileName, 120)}; Dimensions={dto.Width}x{dto.Height}", userId);
            await _repository.SaveAsync();
            return dto;
        }

        public async Task<CulinaryDishCoverDto> GenerateDishCoverAsync(
            Guid organizationId, Guid userId, Guid roleId, CulinaryGenerateDishCoverRequestDto request, CancellationToken cancellationToken)
        {
            if (string.IsNullOrWhiteSpace(request.RecipeName))
            {
                throw new BadRequestCustomException("Recipe name required.", "Enter a dish name before generating a cover picture.");
            }

            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, organizationId);
            SilaCulinaryAiConfiguration cfg = await GetEffectiveConfigAsync(buyer.Id);
            object providerConfig = BuildProviderConfigPayload(cfg, buyer.Id, request.PreferredProvider, roleId);

            CulinaryDishCoverDto? dto = null;
            try
            {
                dto = await PostCulinaryEngineAsync<CulinaryDishCoverDto>(
                    "/v1/recipes/generate-dish-cover",
                    new
                    {
                        recipe_name = request.RecipeName.Trim(),
                        cuisine = request.Cuisine,
                        category = request.Category,
                        cooking_method = request.CookingMethod,
                        provider_config = providerConfig
                    },
                    Math.Max(cfg.RequestTimeoutSeconds, 90),
                    cancellationToken);
            }
            catch (Exception engineEx)
            {
                _logger.LogInfo(
                    $"Culinary engine dish cover unavailable for {request.RecipeName}; trying Gemini directly. {engineEx.Message}");
            }

            // Prefer a real photo: Gemini image models → Google image search → Wikimedia → illustration.
            if (dto == null || string.IsNullOrWhiteSpace(dto.DataUrl) || !IsRealDishPhotoSource(dto.Source))
            {
                CulinaryDishCoverDto? photo = await TryResolveRealDishPhotoAsync(
                    request.RecipeName.Trim(), request.Cuisine, request.Category, request.CookingMethod, cfg, cancellationToken);
                if (photo != null && !string.IsNullOrWhiteSpace(photo.DataUrl))
                {
                    dto = photo;
                }
            }

            if (dto == null || string.IsNullOrWhiteSpace(dto.DataUrl))
            {
                dto = BuildDishCoverIllustration(request.RecipeName.Trim(), request.Cuisine, request.Category);
            }

            AddWorkflowEvent(buyer.Id, Common.SILA_REF_CULINARY_RECIPE_DRAFT, Guid.Empty,
                Common.SILA_AUDIT_CULINARY_RECIPE_IMAGE,
                $"Cover generated via Culinary Intelligence; source={dto.Source}; dish={Truncate(request.RecipeName, 80)}", userId);
            await _repository.SaveAsync();
            return dto;
        }

        public async Task<CulinaryDishNameSuggestResponseDto> SuggestDishNamesAsync(
            Guid organizationId, Guid userId, Guid roleId, CulinaryDishNameSuggestRequestDto request, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, organizationId);
            SilaAccess.RequireAnyPermission(_repository, _logger, buyer.Id, userId, roleId,
                Common.PERM_SILA_ME_RECIPE_VIEW, Common.PERM_SILA_ME_RECIPE_MANAGE, Common.PERM_SILA_ME_RECIPE_APPROVE);

            string query = (request.Query ?? string.Empty).Trim();
            if (query.Length < 2)
            {
                return new CulinaryDishNameSuggestResponseDto
                {
                    Query = query,
                    CorrectedName = query,
                    Corrected = false,
                    Suggestions = new List<CulinaryDishNameSuggestionDto>(),
                    Source = "empty",
                };
            }

            SilaCulinaryAiConfiguration cfg = await GetOrCreateAiConfigAsync(buyer.Id);
            string? geminiKey = cfg.AllowExternalAi && cfg.GeminiEnabled ? UnprotectOrNull(cfg.ProtectedGeminiApiKey) : null;
            int limit = Math.Clamp(request.Limit <= 0 ? 8 : request.Limit, 1, 12);

            try
            {
                CulinaryDishNameSuggestResponseDto engine = await PostCulinaryEngineAsync<CulinaryDishNameSuggestResponseDto>(
                    "/v1/recipes/suggest-dish-names",
                    new
                    {
                        query,
                        limit,
                        allow_llm_correction = request.AllowLlmCorrection,
                        gemini_enabled = cfg.AllowExternalAi && cfg.GeminiEnabled && !string.IsNullOrWhiteSpace(geminiKey),
                        gemini_api_key = geminiKey,
                        gemini_model = string.IsNullOrWhiteSpace(cfg.GeminiModel) ? "gemini-3.5-flash-lite" : cfg.GeminiModel,
                    },
                    timeoutSeconds: Math.Min(Math.Max(cfg.RequestTimeoutSeconds <= 0 ? 20 : cfg.RequestTimeoutSeconds, 8), 45),
                    cancellationToken);

                engine.Query = string.IsNullOrWhiteSpace(engine.Query) ? query : engine.Query.Trim();
                engine.CorrectedName = string.IsNullOrWhiteSpace(engine.CorrectedName)
                    ? (engine.Suggestions.FirstOrDefault()?.Name ?? query)
                    : engine.CorrectedName.Trim();
                engine.Suggestions ??= new List<CulinaryDishNameSuggestionDto>();
                return engine;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Dish-name suggest failed for buyer {BuyerId}; returning empty list.", buyer.Id);
                return new CulinaryDishNameSuggestResponseDto
                {
                    Query = query,
                    CorrectedName = query,
                    Corrected = false,
                    Suggestions = new List<CulinaryDishNameSuggestionDto>(),
                    Source = "fallback",
                };
            }
        }

        public async Task CancelGenerationAsync(
            Guid organizationId, Guid userId, string generationReference, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, organizationId);
            HttpClient client = _httpClientFactory.CreateClient(Common.HTTP_CLIENT_CULINARY_ENGINE);
            string url = $"{GetCulinaryEngineBaseUrl()}/v1/recipes/cancel/{Uri.EscapeDataString(generationReference)}";
            try
            {
                using HttpResponseMessage _ = await client.PostAsync(url, null, cancellationToken);
            }
            catch
            {
                // Best-effort cancellation signal to Python worker.
            }

            AddWorkflowEvent(buyer.Id, Common.SILA_REF_CULINARY_RECIPE_DRAFT, Guid.Empty,
                Common.SILA_AUDIT_CULINARY_RECIPE_CANCELLED,
                $"Generation cancelled: {Truncate(generationReference, 80)}", userId);
            await _repository.SaveAsync();
        }

        public async Task<List<CulinaryRecipeDraftSummaryDto>> ListDraftsAsync(
            Guid organizationId, Guid userId, Guid roleId, string? status, string? search, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, organizationId);
            List<Guid> allowedLocations = await SilaAccess.GetLocationIdsAsync(_repository, buyer.Id, userId, roleId, cancellationToken);
            bool fullAccess = SilaAccess.HasFullAccess(roleId);

            IQueryable<SilaCulinaryRecipeDraft> query = _repository.SilaCulinaryRecipeDraft
                .FindByCondition(x => x.BuyerId == buyer.Id && x.IsActive);

            if (!fullAccess)
            {
                query = query.Where(x => x.CreatedByUserId == userId || (x.LocationId != null && allowedLocations.Contains(x.LocationId.Value)));
            }
            if (!string.IsNullOrWhiteSpace(status))
            {
                string st = status.Trim().ToUpperInvariant();
                query = query.Where(x => x.Status == st);
            }
            if (!string.IsNullOrWhiteSpace(search))
            {
                string term = search.Trim();
                query = query.Where(x => x.RecipeName.Contains(term) || x.DraftReference.Contains(term));
            }

            List<SilaCulinaryRecipeDraft> rows = await query
                .OrderByDescending(x => x.DateUpdated)
                .Take(100)
                .ToListAsync(cancellationToken);

            List<Guid> draftIds = rows.Select(r => r.Id).ToList();
            Dictionary<Guid, SilaCulinaryRecipeLifecycle> lifecycles = new();
            if (draftIds.Count > 0)
            {
                List<SilaCulinaryRecipeLifecycle> lcRows = await _repository.SilaCulinaryRecipeLifecycle
                    .FindByCondition(x => x.BuyerId == buyer.Id && x.IsActive && draftIds.Contains(x.DraftId))
                    .ToListAsync(cancellationToken);
                foreach (SilaCulinaryRecipeLifecycle lc in lcRows)
                {
                    lifecycles[lc.DraftId] = lc;
                }
            }

            return rows.Select(d =>
            {
                CulinaryRecipeDraftSummaryDto summary = MapSummaryDto(d);
                if (lifecycles.TryGetValue(d.Id, out SilaCulinaryRecipeLifecycle? lc) && lc != null)
                {
                    summary.ProductionRecipeId = lc.ProductionRecipeId;
                    summary.ProductionRecipeCode = lc.ProductionRecipeCode;
                    summary.LifecycleStatus = lc.LifecycleStatus;
                }
                return summary;
            }).ToList();
        }

        public async Task<CulinaryRecipeDraftDetailDto> GetDraftAsync(
            Guid organizationId, Guid userId, Guid roleId, Guid draftId, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, organizationId);
            SilaCulinaryRecipeDraft draft = await GetAuthorizedDraftAsync(buyer.Id, userId, roleId, draftId, cancellationToken);
            return await MapDetailDtoAsync(draft, cancellationToken);
        }

        public async Task<CulinaryRecipeDraftDetailDto> SaveDraftAsync(
            Guid organizationId, Guid userId, Guid roleId, string actorName, Guid draftId,
            CulinarySaveDraftRequestDto request, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, organizationId);
            SilaCulinaryRecipeDraft draft = await GetAuthorizedDraftAsync(buyer.Id, userId, roleId, draftId, cancellationToken);

            if (request.ExpectedRevisionNumber > 0 && request.ExpectedRevisionNumber != draft.RevisionNumber)
            {
                throw new BadRequestCustomException(
                    "Concurrent modification detected.",
                    $"Draft revision is currently {draft.RevisionNumber}, but your editor submitted {request.ExpectedRevisionNumber}. Reload the latest revision before saving.");
            }

            // Deterministically validate & normalize via Python validator before saving.
            PythonValidationResponse validated = await PostCulinaryEngineAsync<PythonValidationResponse>(
                "/v1/recipes/validate", request.Payload, 15, cancellationToken);

            // Preserve Creation Studio fields the validator historically stripped (cover, POS, outlets).
            MergeStudioHeaderFields(request.Payload.Header, validated.Recipe.Header);

            string payloadJson = JsonSerializer.Serialize(validated.Recipe, SnakeJson);
            List<CulinaryValidationWarningDto> validatedWarnings = validated.Warnings ?? new List<CulinaryValidationWarningDto>();
            string warningsJson = JsonSerializer.Serialize(validatedWarnings, SnakeJson);

            draft.RecipeName = Truncate(validated.Recipe.Header.ProposedName, 200);
            draft.BaseServings = validated.Recipe.Header.BaseServings;
            draft.IngredientCount = validated.Recipe.Ingredients.Count;
            draft.ValidationStatus = validated.ValidationStatus;
            draft.PayloadJson = payloadJson;
            draft.ValidationWarningsJson = warningsJson;
            if (!string.IsNullOrWhiteSpace(request.Status))
            {
                draft.Status = NormalizeDraftStatus(request.Status);
            }
            else if (draft.Status == "GENERATED" || draft.Status == "VALIDATION_REQUIRED")
            {
                draft.Status = validatedWarnings.Any(w => w.Severity == "ERROR") ? "VALIDATION_REQUIRED" : "CHEF_REVIEW";
            }

            if (request.Conversation != null)
            {
                draft.ConversationJson = JsonSerializer.Serialize(request.Conversation, CamelJson);
            }

            draft.RevisionNumber += 1;

            _repository.SilaCulinaryRecipeRevision.Create(new SilaCulinaryRecipeRevision
            {
                Id = Guid.NewGuid(),
                DraftId = draft.Id,
                BuyerId = buyer.Id,
                RevisionNumber = draft.RevisionNumber,
                ChangeType = string.IsNullOrWhiteSpace(request.ChangeType) ? "CHEF_EDIT" : Truncate(request.ChangeType, 60),
                ChangeSummary = string.IsNullOrWhiteSpace(request.ChangeSummary) ? "Chef updated recipe draft." : Truncate(request.ChangeSummary, 1000),
                PayloadJson = payloadJson,
                Provider = draft.Provider,
                Model = draft.Model,
                ActorUserId = userId,
                ActorName = actorName,
                IsActive = true
            });

            AddWorkflowEvent(buyer.Id, Common.SILA_REF_CULINARY_RECIPE_DRAFT, draft.Id,
                Common.SILA_AUDIT_CULINARY_RECIPE_SAVED,
                $"Draft={draft.DraftReference}; Rev={draft.RevisionNumber}; Status={draft.Status}", userId);
            AddWorkflowEvent(buyer.Id, Common.SILA_REF_CULINARY_RECIPE_DRAFT, draft.Id,
                Common.SILA_AUDIT_CULINARY_RECIPE_REVISED,
                $"Draft={draft.DraftReference}; Change={Truncate(request.ChangeSummary, 150)}", userId);

            await _repository.SaveAsync();
            return await MapDetailDtoAsync(draft, cancellationToken);
        }

        public async Task<CulinaryRecipeDraftDetailDto> CreateManualDraftAsync(
            Guid organizationId, Guid userId, Guid roleId, string actorName,
            CulinaryCreateManualDraftRequestDto request, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, organizationId);
            SilaCulinaryAiConfiguration cfg = await GetEffectiveConfigAsync(buyer.Id);
            EnsurePhase1AEnabled(cfg);

            string recipeName = string.IsNullOrWhiteSpace(request.RecipeName) ? "New Recipe" : Truncate(request.RecipeName.Trim(), 200);
            decimal servings = request.Servings > 0 ? request.Servings : 10m;
            decimal servingSize = request.ServingSize > 0 ? request.ServingSize : 180m;
            string servingUom = string.IsNullOrWhiteSpace(request.ServingUom) ? "G" : Truncate(request.ServingUom.Trim().ToUpperInvariant(), 20);
            string recipeType = string.IsNullOrWhiteSpace(request.RecipeType) ? "STANDARD_RECIPE" : Truncate(request.RecipeType.Trim().ToUpperInvariant(), 60);

            InventoryLocation? selectedLocation = null;
            string? propertyName = null;
            string? outletName = null;
            Guid? primaryLocationId = request.LocationId
                ?? request.LocationIds.FirstOrDefault();
            if (primaryLocationId.HasValue && primaryLocationId.Value != Guid.Empty)
            {
                await SilaAccess.EnsureLocationAccessAsync(_repository, _logger, buyer.Id, userId, roleId, primaryLocationId.Value, cancellationToken);
                selectedLocation = await SilaAccess.GetLocationAsync(_repository, _logger, buyer.Id, primaryLocationId.Value);
                BuyerProperty? prop = await _repository.BuyerProperty.FindFirstByConditionAsync(
                    x => x.Id == selectedLocation.PropertyId && x.BuyerId == buyer.Id && x.IsActive);
                propertyName = prop?.PropertyName;
                if (selectedLocation.OutletId.HasValue)
                {
                    BuyerOutlet? outlet = await _repository.BuyerOutlet.FindFirstByConditionAsync(
                        x => x.Id == selectedLocation.OutletId.Value && x.BuyerId == buyer.Id && x.IsActive);
                    outletName = outlet?.OutletName;
                }
            }

            List<string> locationIdStrings = request.LocationIds
                .Where(id => id != Guid.Empty)
                .Select(id => id.ToString())
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();
            if (primaryLocationId.HasValue && primaryLocationId.Value != Guid.Empty
                && !locationIdStrings.Contains(primaryLocationId.Value.ToString(), StringComparer.OrdinalIgnoreCase))
            {
                locationIdStrings.Insert(0, primaryLocationId.Value.ToString());
            }

            CulinaryStructuredRecipePayloadDto payload = new()
            {
                Header = new CulinaryRecipeHeaderDto
                {
                    ProposedName = recipeName,
                    Description = string.Empty,
                    Cuisine = request.Cuisine?.Trim() ?? string.Empty,
                    Category = request.Category?.Trim() ?? string.Empty,
                    RecipeType = recipeType,
                    BaseServings = servings,
                    ServingSize = servingSize,
                    ServingUom = servingUom,
                    PrepDurationMinutes = 0,
                    CookDurationMinutes = 0,
                    TotalDurationMinutes = 0,
                    CookingMethod = string.Empty,
                    Difficulty = "MEDIUM",
                    ChefVerificationRequired = true,
                    NutritionStatus = "UNAVAILABLE_OR_UNVERIFIED",
                    LocationIds = locationIdStrings.Count > 0 ? locationIdStrings : null,
                    OperationalUsage = request.OperationalUsage?.Where(x => !string.IsNullOrWhiteSpace(x)).Select(x => x.Trim().ToUpperInvariant()).Distinct().ToList()
                },
                Ingredients = new List<CulinaryIngredientLineDto>(),
                Instructions = new List<CulinaryInstructionStepDto>(),
                SubRecipes = new List<CulinarySubRecipeDto>(),
                Assumptions = new List<string> { "Manual draft created without AI generation." },
                Warnings = new List<string>(),
                ChefNotes = string.Empty,
                CostValidationNote = "Costing available after ingredients and materials are mapped."
            };

            string payloadJson = JsonSerializer.Serialize(payload, SnakeJson);
            string draftRef = $"MAN-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}";

            SilaCulinaryRecipeDraft draft = new()
            {
                Id = Guid.NewGuid(),
                BuyerId = buyer.Id,
                DraftReference = draftRef,
                RecipeName = recipeName,
                GenerationMode = "MANUAL",
                Status = "DRAFT",
                PropertyId = selectedLocation?.PropertyId,
                PropertyName = propertyName,
                LocationId = selectedLocation?.Id,
                KitchenName = selectedLocation == null
                    ? null
                    : (string.IsNullOrWhiteSpace(selectedLocation.LocationName) ? selectedLocation.LocationCode : selectedLocation.LocationName),
                OutletId = selectedLocation?.OutletId,
                OutletName = outletName,
                BaseServings = servings,
                IngredientCount = 0,
                Provider = "MANUAL",
                Model = "NONE",
                PromptVersion = SilaCulinaryAiSettings.PROMPT_VERSION_V1,
                GenerationReference = draftRef,
                ValidationStatus = "PENDING_CHEF_INPUT",
                RevisionNumber = 1,
                PayloadJson = payloadJson,
                ValidationWarningsJson = "[]",
                ConversationJson = "[]",
                TotalInputTokens = 0,
                TotalOutputTokens = 0,
                EstimatedCostUsd = 0m,
                CreatedByUserId = userId,
                CreatedByName = actorName,
                IsActive = true
            };

            _repository.SilaCulinaryRecipeDraft.Create(draft);
            _repository.SilaCulinaryRecipeRevision.Create(new SilaCulinaryRecipeRevision
            {
                Id = Guid.NewGuid(),
                DraftId = draft.Id,
                BuyerId = buyer.Id,
                RevisionNumber = 1,
                ChangeType = "MANUAL_CREATE",
                ChangeSummary = "Empty manual recipe draft opened in Recipe Creation Studio.",
                PayloadJson = payloadJson,
                Provider = "MANUAL",
                Model = "NONE",
                ActorUserId = userId,
                ActorName = actorName,
                IsActive = true
            });
            AddWorkflowEvent(buyer.Id, Common.SILA_REF_CULINARY_RECIPE_DRAFT, draft.Id,
                Common.SILA_AUDIT_CULINARY_RECIPE_SAVED,
                $"ManualDraft={draft.DraftReference}; Type={recipeType}", userId);

            await _repository.SaveAsync();
            return await MapDetailDtoAsync(draft, cancellationToken);
        }

        public async Task<CulinaryRecipeDraftDetailDto> DuplicateDraftAsync(
            Guid organizationId, Guid userId, Guid roleId, string actorName, Guid draftId, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, organizationId);
            SilaCulinaryRecipeDraft source = await GetAuthorizedDraftAsync(buyer.Id, userId, roleId, draftId, cancellationToken);

            SilaCulinaryRecipeDraft copy = new()
            {
                Id = Guid.NewGuid(),
                BuyerId = buyer.Id,
                DraftReference = $"AIR-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}",
                RecipeName = Truncate($"{source.RecipeName} (Copy)", 200),
                GenerationMode = source.GenerationMode,
                Status = "DRAFT",
                PropertyId = source.PropertyId,
                PropertyName = source.PropertyName,
                LocationId = source.LocationId,
                KitchenName = source.KitchenName,
                OutletId = source.OutletId,
                OutletName = source.OutletName,
                SourceRecipeId = source.SourceRecipeId,
                SourceDocumentName = source.SourceDocumentName,
                BaseServings = source.BaseServings,
                IngredientCount = source.IngredientCount,
                Provider = source.Provider,
                Model = source.Model,
                PromptVersion = source.PromptVersion,
                GenerationReference = source.GenerationReference,
                ValidationStatus = source.ValidationStatus,
                RevisionNumber = 1,
                PayloadJson = source.PayloadJson,
                ValidationWarningsJson = source.ValidationWarningsJson,
                ConversationJson = source.ConversationJson,
                TotalInputTokens = 0,
                TotalOutputTokens = 0,
                EstimatedCostUsd = 0m,
                CreatedByUserId = userId,
                CreatedByName = actorName,
                IsActive = true
            };
            _repository.SilaCulinaryRecipeDraft.Create(copy);
            _repository.SilaCulinaryRecipeRevision.Create(new SilaCulinaryRecipeRevision
            {
                Id = Guid.NewGuid(),
                DraftId = copy.Id,
                BuyerId = buyer.Id,
                RevisionNumber = 1,
                ChangeType = "DUPLICATED",
                ChangeSummary = $"Duplicated from {source.DraftReference} (Rev {source.RevisionNumber}).",
                PayloadJson = source.PayloadJson,
                Provider = source.Provider,
                Model = source.Model,
                ActorUserId = userId,
                ActorName = actorName,
                IsActive = true
            });
            AddWorkflowEvent(buyer.Id, Common.SILA_REF_CULINARY_RECIPE_DRAFT, copy.Id,
                Common.SILA_AUDIT_CULINARY_RECIPE_DUPLICATED,
                $"Source={source.DraftReference}; NewDraft={copy.DraftReference}", userId);

            await _repository.SaveAsync();
            return await MapDetailDtoAsync(copy, cancellationToken);
        }

        public async Task<CulinaryRecipeDraftDetailDto> RestoreRevisionAsync(
            Guid organizationId, Guid userId, Guid roleId, string actorName, Guid draftId, int revisionNumber, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, organizationId);
            SilaCulinaryRecipeDraft draft = await GetAuthorizedDraftAsync(buyer.Id, userId, roleId, draftId, cancellationToken);
            SilaCulinaryRecipeRevision? rev = await _repository.SilaCulinaryRecipeRevision.FindFirstByConditionAsync(
                x => x.DraftId == draft.Id && x.BuyerId == buyer.Id && x.RevisionNumber == revisionNumber && x.IsActive);
            if (rev == null)
            {
                throw new NotFoundCustomException("Revision not found.", $"Revision #{revisionNumber} was not found for this draft.");
            }

            CulinaryStructuredRecipePayloadDto payload = JsonSerializer.Deserialize<CulinaryStructuredRecipePayloadDto>(rev.PayloadJson, SnakeJson)
                ?? new CulinaryStructuredRecipePayloadDto();

            draft.RecipeName = Truncate(payload.Header.ProposedName, 200);
            draft.BaseServings = payload.Header.BaseServings;
            draft.IngredientCount = payload.Ingredients.Count;
            draft.PayloadJson = rev.PayloadJson;
            draft.Status = "CHEF_REVIEW";
            draft.RevisionNumber += 1;

            _repository.SilaCulinaryRecipeRevision.Create(new SilaCulinaryRecipeRevision
            {
                Id = Guid.NewGuid(),
                DraftId = draft.Id,
                BuyerId = buyer.Id,
                RevisionNumber = draft.RevisionNumber,
                ChangeType = "RESTORED",
                ChangeSummary = $"Restored snapshot from Revision #{revisionNumber}.",
                PayloadJson = rev.PayloadJson,
                Provider = draft.Provider,
                Model = draft.Model,
                ActorUserId = userId,
                ActorName = actorName,
                IsActive = true
            });
            AddWorkflowEvent(buyer.Id, Common.SILA_REF_CULINARY_RECIPE_DRAFT, draft.Id,
                Common.SILA_AUDIT_CULINARY_RECIPE_RESTORED,
                $"Draft={draft.DraftReference}; RestoredFromRev={revisionNumber}; NewRev={draft.RevisionNumber}", userId);

            await _repository.SaveAsync();
            return await MapDetailDtoAsync(draft, cancellationToken);
        }

        public async Task<CulinaryRecipeDraftDetailDto> CancelDraftAsync(
            Guid organizationId, Guid userId, Guid roleId, string actorName, Guid draftId, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, organizationId);
            SilaCulinaryRecipeDraft draft = await GetAuthorizedDraftAsync(buyer.Id, userId, roleId, draftId, cancellationToken);
            draft.Status = "CANCELLED";
            draft.RevisionNumber += 1;

            _repository.SilaCulinaryRecipeRevision.Create(new SilaCulinaryRecipeRevision
            {
                Id = Guid.NewGuid(),
                DraftId = draft.Id,
                BuyerId = buyer.Id,
                RevisionNumber = draft.RevisionNumber,
                ChangeType = "CANCELLED",
                ChangeSummary = "Draft cancelled by user.",
                PayloadJson = draft.PayloadJson,
                Provider = draft.Provider,
                Model = draft.Model,
                ActorUserId = userId,
                ActorName = actorName,
                IsActive = true
            });
            AddWorkflowEvent(buyer.Id, Common.SILA_REF_CULINARY_RECIPE_DRAFT, draft.Id,
                Common.SILA_AUDIT_CULINARY_RECIPE_CANCELLED,
                $"Draft={draft.DraftReference} cancelled", userId);

            await _repository.SaveAsync();
            return await MapDetailDtoAsync(draft, cancellationToken);
        }

        public async Task DeleteDraftAsync(
            Guid organizationId, Guid userId, Guid roleId, string actorName, Guid draftId, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, organizationId);
            SilaCulinaryRecipeDraft draft = await GetAuthorizedDraftAsync(buyer.Id, userId, roleId, draftId, cancellationToken);
            draft.Status = "CANCELLED";
            draft.IsActive = false;
            draft.RevisionNumber += 1;

            _repository.SilaCulinaryRecipeRevision.Create(new SilaCulinaryRecipeRevision
            {
                Id = Guid.NewGuid(),
                DraftId = draft.Id,
                BuyerId = buyer.Id,
                RevisionNumber = draft.RevisionNumber,
                ChangeType = "DELETED",
                ChangeSummary = "Draft deleted from Recent recipe drafts.",
                PayloadJson = draft.PayloadJson,
                Provider = draft.Provider,
                Model = draft.Model,
                ActorUserId = userId,
                ActorName = actorName,
                IsActive = true
            });
            AddWorkflowEvent(buyer.Id, Common.SILA_REF_CULINARY_RECIPE_DRAFT, draft.Id,
                Common.SILA_AUDIT_CULINARY_RECIPE_CANCELLED,
                $"Draft={draft.DraftReference} deleted from recent drafts", userId);

            await _repository.SaveAsync();
        }

        public async Task<(byte[] Content, string ContentType, string FileName)> ExportDraftAsync(
            Guid organizationId, Guid userId, Guid roleId, Guid draftId, string format, CancellationToken cancellationToken)
        {
            CulinaryRecipeDraftDetailDto detail = await GetDraftAsync(organizationId, userId, roleId, draftId, cancellationToken);
            string fmt = (format ?? "JSON").Trim().ToUpperInvariant();
            if (fmt == "CSV")
            {
                StringBuilder sb = new();
                sb.AppendLine("TempRef,Description,NormalizedDescription,Category,Quantity,RecipeUom,QuantityBasis,YieldPercent,ScalingMethod,MaterialMappingStatus");
                foreach (CulinaryIngredientLineDto line in detail.Payload.Ingredients)
                {
                    sb.AppendLine(string.Join(",",
                        CsvCell(line.TempRef),
                        CsvCell(line.Description),
                        CsvCell(line.NormalizedDescription),
                        CsvCell(line.Category),
                        line.Quantity.ToString(System.Globalization.CultureInfo.InvariantCulture),
                        CsvCell(line.RecipeUom),
                        CsvCell(line.QuantityBasis),
                        line.YieldPercent.ToString(System.Globalization.CultureInfo.InvariantCulture),
                        CsvCell(line.ScalingMethod),
                        CsvCell(line.MaterialMappingStatus)));
                }
                return (Encoding.UTF8.GetBytes(sb.ToString()), "text/csv", $"{detail.DraftReference}.csv");
            }

            string json = JsonSerializer.Serialize(detail, new JsonSerializerOptions { WriteIndented = true, PropertyNamingPolicy = JsonNamingPolicy.CamelCase });
            return (Encoding.UTF8.GetBytes(json), "application/json", $"{detail.DraftReference}.json");
        }

        private async Task<SilaCulinaryAiConfiguration> GetEffectiveConfigAsync(Guid buyerId)
        {
            SilaCulinaryAiConfiguration? entity = await _repository.SilaCulinaryAiConfiguration
                .FindFirstByConditionAsync(x => x.BuyerId == buyerId && x.IsActive);
            return entity ?? SilaCulinaryAiSettings.CreateDefault(buyerId);
        }

        private static void EnsurePhase1AEnabled(SilaCulinaryAiConfiguration cfg)
        {
            SilaCulinaryAiFeatureFlagsDto flags = SilaCulinaryAiSettings.ParseFeatureFlags(cfg.FeatureFlagsJson);
            if (!flags.CulinarySuiteEnabled)
            {
                throw new ForBiddenCustomException(
                    "Culinary Intelligence Suite disabled.",
                    "Ask your administrator to enable the Culinary Intelligence Suite in AI Engine Setup.");
            }
        }

        private static void ValidateGenerationRequest(CulinaryGenerateRecipeRequestDto request)
        {
            if (request.Servings <= 0 || request.Servings > 10000)
            {
                throw new BadRequestCustomException("Invalid serving count.", "Servings must be greater than 0 and at most 10,000.");
            }
            if (request.ServingSize <= 0 || request.ServingSize > 100000)
            {
                throw new BadRequestCustomException("Invalid serving size.", "Serving size must be greater than 0.");
            }
            bool hasInput = !string.IsNullOrWhiteSpace(request.RecipeName)
                || !string.IsNullOrWhiteSpace(request.AdditionalInstructions)
                || !string.IsNullOrWhiteSpace(request.ExtractedDocumentText)
                || !string.IsNullOrWhiteSpace(request.ImageBase64)
                || request.SourceRecipeId.HasValue
                || (request.IngredientsToInclude != null && request.IngredientsToInclude.Count > 0);
            if (!hasInput)
            {
                throw new BadRequestCustomException("Recipe input required.", "Enter a recipe name, chef instructions, document, photo, or ingredients.");
            }
        }

        private async Task EnforceTenantBudgetsAsync(Guid buyerId, SilaCulinaryAiConfiguration cfg, CancellationToken cancellationToken)
        {
            DateTime now = DateTime.UtcNow;
            DateTime dayStart = now.Date;
            DateTime monthStart = new(now.Year, now.Month, 1, 0, 0, 0, DateTimeKind.Utc);

            List<SilaCulinaryAiUsageLog> monthLogs = await _repository.SilaCulinaryAiUsageLog
                .FindByCondition(x => x.BuyerId == buyerId && x.IsActive && x.DateCreated >= monthStart)
                .ToListAsync(cancellationToken);

            List<SilaCulinaryAiUsageLog> todayLogs = monthLogs.Where(x => x.DateCreated >= dayStart).ToList();

            if (cfg.DailyRequestLimit > 0 && todayLogs.Count >= cfg.DailyRequestLimit)
            {
                throw new BadRequestCustomException("Daily AI request limit reached.", $"Daily limit of {cfg.DailyRequestLimit} requests has been reached.");
            }
            if (cfg.MonthlyRequestLimit > 0 && monthLogs.Count >= cfg.MonthlyRequestLimit)
            {
                throw new BadRequestCustomException("Monthly AI request limit reached.", $"Monthly limit of {cfg.MonthlyRequestLimit} requests has been reached.");
            }
            if (cfg.DailyTokenBudget > 0 && todayLogs.Sum(x => (long)x.TotalTokens) >= cfg.DailyTokenBudget)
            {
                throw new BadRequestCustomException("Daily AI token budget exceeded.", $"Daily token budget of {cfg.DailyTokenBudget:N0} tokens has been reached.");
            }
            if (cfg.MonthlyCostBudgetUsd > 0 && monthLogs.Sum(x => x.EstimatedCostUsd) >= cfg.MonthlyCostBudgetUsd)
            {
                throw new BadRequestCustomException("Monthly AI cost budget exceeded.", $"Monthly cost budget of ${cfg.MonthlyCostBudgetUsd:0.00} has been reached.");
            }
        }

        private object BuildProviderConfigPayload(
            SilaCulinaryAiConfiguration cfg, Guid buyerId, string? preferredProvider, Guid roleId)
        {
            if (!string.IsNullOrWhiteSpace(preferredProvider))
            {
                string reqProv = preferredProvider.Trim().ToUpperInvariant();
                if (!CanUserSelectProvider(roleId) && !string.Equals(reqProv, cfg.OperatingMode, StringComparison.OrdinalIgnoreCase))
                {
                    throw new ForBiddenCustomException(
                        "Provider selection not permitted.",
                        "Your role must use the administrator-configured AI engine.");
                }
                if (reqProv == SilaCulinaryAiSettings.MODE_GEMINI && (!cfg.AllowExternalAi || !cfg.GeminiEnabled))
                {
                    throw new ForBiddenCustomException("Gemini provider not enabled.", "Gemini is disabled or external AI consent is off.");
                }
                if (reqProv == SilaCulinaryAiSettings.MODE_CLAUDE && (!cfg.AllowExternalAi || !cfg.ClaudeEnabled))
                {
                    throw new ForBiddenCustomException("Claude provider not enabled.", "Claude is disabled or external AI consent is off.");
                }
                if (reqProv == SilaCulinaryAiSettings.MODE_LOCAL && !cfg.LocalEnabled)
                {
                    throw new BadRequestCustomException("Local AI disabled.", "Enable Local AI in AI Engine Setup.");
                }
            }

            string? geminiKey = cfg.AllowExternalAi && cfg.GeminiEnabled ? UnprotectOrNull(cfg.ProtectedGeminiApiKey) : null;
            string? claudeKey = cfg.AllowExternalAi && cfg.ClaudeEnabled ? UnprotectOrNull(cfg.ProtectedClaudeApiKey) : null;

            string operatingMode = string.IsNullOrWhiteSpace(cfg.OperatingMode)
                ? "LOCAL"
                : cfg.OperatingMode.Trim().ToUpperInvariant();
            bool isLocal = operatingMode == SilaCulinaryAiSettings.MODE_LOCAL;
            // Local CPU Ollama needs headroom, but huge token budgets stall recipe generation.
            // External Gemini/Claude need a larger budget so structured recipe JSON is not truncated mid-object.
            int timeoutSeconds = Math.Clamp(cfg.RequestTimeoutSeconds <= 0 ? 90 : cfg.RequestTimeoutSeconds, 1, isLocal ? 180 : 120);
            int maxTokensDefault = isLocal ? 1200 : 8192;
            int maxTokensCeiling = isLocal ? 1600 : 16384;
            int maxOutputTokens = Math.Clamp(
                cfg.MaxOutputTokens <= 0 ? maxTokensDefault : cfg.MaxOutputTokens,
                256,
                maxTokensCeiling);
            if (!isLocal && maxOutputTokens < 4096)
            {
                maxOutputTokens = 4096;
            }

            // Must match sila-culinary-engine ProviderRuntimeConfig field names.
            return new
            {
                tenant_id = buyerId.ToString("D"),
                operating_mode = operatingMode,
                tenant_external_ai_allowed = cfg.AllowExternalAi,
                local_enabled = cfg.LocalEnabled,
                local_endpoint = cfg.LocalEndpoint,
                local_model = string.IsNullOrWhiteSpace(cfg.LocalModel) ? "qwen2.5:1.5b-instruct" : cfg.LocalModel,
                gemini_enabled = cfg.GeminiEnabled,
                gemini_model = string.IsNullOrWhiteSpace(cfg.GeminiModel) ? "gemini-3.5-flash-lite" : cfg.GeminiModel,
                gemini_api_key = geminiKey,
                claude_enabled = cfg.ClaudeEnabled,
                claude_model = string.IsNullOrWhiteSpace(cfg.ClaudeModel) ? "claude-sonnet-4-20250514" : cfg.ClaudeModel,
                claude_api_key = claudeKey,
                timeout_seconds = timeoutSeconds,
                max_output_tokens = maxOutputTokens,
                temperature = Math.Clamp(cfg.Temperature < 0 ? 0.2m : cfg.Temperature, 0m, 1m),
                max_retries = Math.Clamp(cfg.RetryCount < 0 ? 1 : cfg.RetryCount, 0, 3),
                fallback_policy = string.IsNullOrWhiteSpace(cfg.FallbackPolicy) ? "NONE" : cfg.FallbackPolicy.Trim().ToUpperInvariant(),
                task_routing = SilaCulinaryAiSettings.ParseTaskRouting(cfg.TaskRoutingJson)
            };
        }

        private static string MapGenerationModeForEngine(string? mode)
        {
            string raw = (mode ?? "DISH_NAME").Trim().ToUpperInvariant();
            return raw switch
            {
                "DETAILED_INSTRUCTIONS" or "INSTRUCTIONS" => "INSTRUCTIONS",
                "BUDGET" or "BUDGET_BASED" => "BUDGET_BASED",
                "DISH_PHOTOGRAPH" or "DISH_IMAGE" => "DISH_IMAGE",
                "RECIPE_DOCUMENT" or "DOCUMENT" => "DOCUMENT",
                "AVAILABLE_INGREDIENTS" => "AVAILABLE_INGREDIENTS",
                "EXISTING_RECIPE" => "EXISTING_RECIPE",
                _ => "DISH_NAME"
            };
        }

        private static string MapRecipeTypeForEngine(string? recipeType)
        {
            string raw = (recipeType ?? "STANDARD_RECIPE").Trim().ToUpperInvariant();
            return raw switch
            {
                "SUB_RECIPE" => "SUB_RECIPE",
                "BANQUET_BATCH" or "BATCH_RECIPE" => "BATCH_RECIPE",
                "DIRECT_ITEM" => "DIRECT_ITEM",
                "VARIANT_RECIPE" => "VARIANT_RECIPE",
                _ => "STANDARD_RECIPE"
            };
        }

        private static string MapRegenSectionForEngine(string? section)
        {
            string raw = (section ?? string.Empty).Trim().ToLowerInvariant();
            return raw switch
            {
                "description" => "description",
                "ingredients" => "ingredients",
                "instructions" or "preparation" or "cooking" => "instructions",
                "cooking_method" or "cooking-method" => "cooking_method",
                "sub_recipes" or "sub-recipes" or "subrecipes" => "sub_recipes",
                "plating" => "plating",
                "alternatives" => "alternatives",
                "dietary" or "allergens" or "nutrition" => "dietary",
                _ => raw
            };
        }

        private string? UnprotectOrNull(string? encrypted)
        {
            if (string.IsNullOrWhiteSpace(encrypted)) return null;
            try { return _protector.Unprotect(encrypted); }
            catch { return null; }
        }

        private static bool CanUserSelectProvider(Guid roleId) =>
            SilaAccess.HasFullAccess(roleId) || roleId == Common.OUTLET_MANAGER_ROLE_ID;

        private static List<string> GetEnabledProviders(SilaCulinaryAiConfiguration cfg)
        {
            List<string> list = new();
            if (cfg.LocalEnabled) list.Add(SilaCulinaryAiSettings.MODE_LOCAL);
            if (cfg.AllowExternalAi && cfg.GeminiEnabled && !string.IsNullOrWhiteSpace(cfg.ProtectedGeminiApiKey))
                list.Add(SilaCulinaryAiSettings.MODE_GEMINI);
            if (cfg.AllowExternalAi && cfg.ClaudeEnabled && !string.IsNullOrWhiteSpace(cfg.ProtectedClaudeApiKey))
                list.Add(SilaCulinaryAiSettings.MODE_CLAUDE);
            if (cfg.OperatingMode == SilaCulinaryAiSettings.MODE_HYBRID)
                list.Add(SilaCulinaryAiSettings.MODE_HYBRID);
            return list;
        }

        private async Task<List<CulinaryAvailableStockItemDto>> LoadBoundedStockAsync(
            Guid buyerId, Guid locationId, int limit, CancellationToken cancellationToken)
        {
            var rows = await (
                from b in _repository.InventoryBalance.FindByCondition(x => x.BuyerId == buyerId && x.LocationId == locationId && x.IsActive && x.OnHandQty > 0)
                join m in _repository.ItemBuyerMaster.FindByCondition(x => x.BuyerId == buyerId && x.IsActive)
                    on b.MaterialId equals m.Id
                orderby b.OnHandQty descending
                select new CulinaryAvailableStockItemDto
                {
                    MaterialId = m.Id,
                    MaterialCode = m.MaterialCode,
                    Description = m.Description,
                    OnHandQty = b.OnHandQty,
                    BaseUom = b.BaseUom
                })
                .Take(limit)
                .ToListAsync(cancellationToken);
            return rows;
        }

        private async Task<string?> BuildExistingRecipeSummaryAsync(Guid buyerId, Guid recipeId, CancellationToken cancellationToken)
        {
            Recipe? recipe = await _repository.Recipe.FindFirstByConditionAsync(
                x => x.Id == recipeId && x.BuyerId == buyerId && x.IsActive);
            if (recipe == null)
            {
                throw new NotFoundCustomException("Referenced recipe not found.", "Select an active recipe belonging to your organization.");
            }
            List<RecipeIngredient> lines = await _repository.RecipeIngredient
                .FindByCondition(x => x.RecipeId == recipe.Id && x.IsActive && x.Version == recipe.Version)
                .OrderBy(x => x.Sequence)
                .Take(40)
                .ToListAsync(cancellationToken);

            StringBuilder sb = new();
            sb.AppendLine($"Reference Recipe: {recipe.Name} ({recipe.RecipeCode}), Category: {recipe.Category}, Servings: {recipe.ServingQty} {recipe.ServingUom}");
            foreach (RecipeIngredient line in lines)
            {
                sb.AppendLine($"- {line.ItemName}: {line.Quantity:0.###} {line.Uom}");
            }
            return sb.ToString();
        }

        private async Task<SilaCulinaryRecipeDraft> GetAuthorizedDraftAsync(
            Guid buyerId, Guid userId, Guid roleId, Guid draftId, CancellationToken cancellationToken)
        {
            SilaCulinaryRecipeDraft? draft = await _repository.SilaCulinaryRecipeDraft
                .FindFirstByConditionAsync(x => x.Id == draftId && x.BuyerId == buyerId && x.IsActive);
            if (draft == null)
            {
                throw new NotFoundCustomException("AI Recipe Draft not found.", "The requested recipe draft does not exist in your tenant.");
            }

            if (!SilaAccess.HasFullAccess(roleId))
            {
                if (draft.LocationId.HasValue)
                {
                    await SilaAccess.EnsureLocationAccessAsync(_repository, _logger, buyerId, userId, roleId, draft.LocationId.Value, cancellationToken);
                }
                else if (draft.CreatedByUserId != userId)
                {
                    throw new ForBiddenCustomException("Draft access denied.", "You can only open drafts you created or drafts for your assigned kitchens.");
                }
            }

            return draft;
        }

        private async Task<T> PostCulinaryEngineAsync<T>(
            string path, object body, int timeoutSeconds, CancellationToken cancellationToken)
        {
            HttpClient client = _httpClientFactory.CreateClient(Common.HTTP_CLIENT_CULINARY_ENGINE);
            using CancellationTokenSource cts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            // Local Ollama recipe generation can exceed 2 minutes on CPU hosts.
            cts.CancelAfter(TimeSpan.FromSeconds(Math.Clamp(timeoutSeconds, 10, 210)));

            string url = $"{GetCulinaryEngineBaseUrl()}{path}";
            string json = JsonSerializer.Serialize(body, SnakeJson);
            using StringContent content = new(json, Encoding.UTF8, "application/json");
            using HttpResponseMessage response = await client.PostAsync(url, content, cts.Token);
            string raw = await response.Content.ReadAsStringAsync(cts.Token);

            if (!response.IsSuccessStatusCode)
            {
                throw new InvalidOperationException(ExtractPythonError(raw));
            }

            T? result = JsonSerializer.Deserialize<T>(raw, SnakeJson);
            if (result == null)
            {
                throw new InvalidOperationException("Culinary engine returned an empty response.");
            }
            return result;
        }

        private string GetCulinaryEngineBaseUrl() =>
            (_configuration[Common.CULINARY_ENGINE_URL] ?? "http://127.0.0.1:8013").TrimEnd('/');

        private void AddWorkflowEvent(
            Guid buyerId, string refType, Guid refId, string action, string comment, Guid actorUserId)
        {
            _repository.InventoryWorkflowEvent.Create(new InventoryWorkflowEvent
            {
                Id = Guid.NewGuid(),
                BuyerId = buyerId,
                ReferenceType = refType,
                ReferenceId = refId,
                Action = action,
                Comment = SanitizeMessage(Truncate(comment, 490)),
                ActorUserId = actorUserId,
                IsActive = true
            });
        }

        private static CulinaryRecipeDraftSummaryDto MapSummaryDto(SilaCulinaryRecipeDraft d) => new()
        {
            Id = d.Id,
            DraftReference = d.DraftReference,
            RecipeName = d.RecipeName,
            GenerationMode = d.GenerationMode,
            Status = d.Status,
            PropertyName = d.PropertyName,
            KitchenName = d.KitchenName,
            BaseServings = d.BaseServings,
            IngredientCount = d.IngredientCount,
            Provider = d.Provider,
            Model = d.Model,
            ValidationStatus = d.ValidationStatus,
            RevisionNumber = d.RevisionNumber,
            TotalTokens = d.TotalInputTokens + d.TotalOutputTokens,
            EstimatedCostUsd = d.EstimatedCostUsd,
            CreatedByName = d.CreatedByName,
            CreatedOnUtc = d.DateCreated,
            UpdatedOnUtc = d.DateUpdated
        };

        private async Task<CulinaryRecipeDraftDetailDto> MapDetailDtoAsync(SilaCulinaryRecipeDraft d, CancellationToken cancellationToken)
        {
            List<SilaCulinaryRecipeRevision> revisions = await _repository.SilaCulinaryRecipeRevision
                .FindByCondition(x => x.DraftId == d.Id && x.BuyerId == d.BuyerId && x.IsActive)
                .OrderByDescending(x => x.RevisionNumber)
                .ToListAsync(cancellationToken);

            CulinaryStructuredRecipePayloadDto payload = string.IsNullOrWhiteSpace(d.PayloadJson)
                ? new CulinaryStructuredRecipePayloadDto()
                : JsonSerializer.Deserialize<CulinaryStructuredRecipePayloadDto>(d.PayloadJson, SnakeJson) ?? new CulinaryStructuredRecipePayloadDto();

            List<CulinaryValidationWarningDto> warnings = string.IsNullOrWhiteSpace(d.ValidationWarningsJson)
                ? new List<CulinaryValidationWarningDto>()
                : JsonSerializer.Deserialize<List<CulinaryValidationWarningDto>>(d.ValidationWarningsJson, SnakeJson) ?? new List<CulinaryValidationWarningDto>();

            List<CulinaryConversationTurnDto> conversation = string.IsNullOrWhiteSpace(d.ConversationJson)
                ? new List<CulinaryConversationTurnDto>()
                : JsonSerializer.Deserialize<List<CulinaryConversationTurnDto>>(d.ConversationJson, CamelJson) ?? new List<CulinaryConversationTurnDto>();

            return new CulinaryRecipeDraftDetailDto
            {
                Id = d.Id,
                DraftReference = d.DraftReference,
                RecipeName = d.RecipeName,
                GenerationMode = d.GenerationMode,
                Status = d.Status,
                PropertyId = d.PropertyId,
                PropertyName = d.PropertyName,
                LocationId = d.LocationId,
                KitchenName = d.KitchenName,
                OutletId = d.OutletId,
                OutletName = d.OutletName,
                SourceRecipeId = d.SourceRecipeId,
                SourceDocumentName = d.SourceDocumentName,
                BaseServings = d.BaseServings,
                IngredientCount = d.IngredientCount,
                Provider = d.Provider,
                Model = d.Model,
                PromptVersion = d.PromptVersion,
                GenerationReference = d.GenerationReference,
                ValidationStatus = d.ValidationStatus,
                RevisionNumber = d.RevisionNumber,
                TotalInputTokens = d.TotalInputTokens,
                TotalOutputTokens = d.TotalOutputTokens,
                TotalTokens = d.TotalInputTokens + d.TotalOutputTokens,
                EstimatedCostUsd = d.EstimatedCostUsd,
                CreatedByName = d.CreatedByName,
                CreatedOnUtc = d.DateCreated,
                UpdatedOnUtc = d.DateUpdated,
                Payload = payload,
                ValidationWarnings = warnings,
                Conversation = conversation,
                Revisions = revisions.Select(r => new CulinaryRecipeRevisionDto
                {
                    Id = r.Id,
                    RevisionNumber = r.RevisionNumber,
                    ChangeType = r.ChangeType,
                    ChangeSummary = r.ChangeSummary,
                    Provider = r.Provider,
                    Model = r.Model,
                    ActorName = r.ActorName,
                    CreatedOnUtc = r.DateCreated,
                    Payload = JsonSerializer.Deserialize<CulinaryStructuredRecipePayloadDto>(r.PayloadJson, SnakeJson) ?? new CulinaryStructuredRecipePayloadDto()
                }).ToList()
            };
        }

        private static string NormalizeDraftStatus(string status)
        {
            string s = status.Trim().ToUpperInvariant();
            string[] allowed =
            {
                "DRAFT", "GENERATING", "GENERATED", "VALIDATION_REQUIRED",
                "CHEF_REVIEW", "READY_FOR_MATERIAL_MAPPING", "CANCELLED", "FAILED"
            };
            return allowed.Contains(s) ? s : "CHEF_REVIEW";
        }

        private static string SanitizeMessage(string msg)
        {
            if (string.IsNullOrWhiteSpace(msg)) return "Unknown error.";
            return SecretPattern.Replace(msg, "[REDACTED]");
        }

        private static string ExtractPythonError(string raw)
        {
            if (string.IsNullOrWhiteSpace(raw)) return "Culinary engine call failed.";
            try
            {
                using JsonDocument doc = JsonDocument.Parse(raw);
                if (doc.RootElement.TryGetProperty("detail", out JsonElement detail))
                {
                    if (detail.ValueKind == JsonValueKind.Object
                        && detail.TryGetProperty("message", out JsonElement message)
                        && message.ValueKind == JsonValueKind.String)
                    {
                        return SanitizeMessage(Truncate(message.GetString() ?? "Culinary engine call failed.", 400));
                    }

                    if (detail.ValueKind == JsonValueKind.Array)
                    {
                        List<string> parts = new();
                        foreach (JsonElement item in detail.EnumerateArray())
                        {
                            string? msg = item.TryGetProperty("msg", out JsonElement msgEl) ? msgEl.GetString() : null;
                            string loc = item.TryGetProperty("loc", out JsonElement locEl) ? locEl.ToString() : string.Empty;
                            if (!string.IsNullOrWhiteSpace(msg))
                            {
                                parts.Add(string.IsNullOrWhiteSpace(loc) ? msg : $"{msg} ({loc})");
                            }
                            if (parts.Count >= 3) break;
                        }
                        if (parts.Count > 0)
                        {
                            return SanitizeMessage(Truncate(string.Join("; ", parts), 400));
                        }
                    }

                    return SanitizeMessage(Truncate(detail.ToString(), 400));
                }
            }
            catch
            {
                // Non-JSON response.
            }
            return SanitizeMessage(Truncate(raw, 400));
        }

        private static string Truncate(string? value, int maxLen)
        {
            if (string.IsNullOrEmpty(value)) return string.Empty;
            return value.Length <= maxLen ? value : value[..maxLen];
        }

        private static bool IsRealDishPhotoSource(string? source)
        {
            string key = (source ?? "").Trim().ToUpperInvariant();
            return key is "AI_GENERATED" or "GOOGLE_SEARCH" or "WEB_PHOTO" or "UPLOAD";
        }

        private async Task<CulinaryDishCoverDto?> TryResolveRealDishPhotoAsync(
            string recipeName,
            string? cuisine,
            string? category,
            string? cookingMethod,
            SilaCulinaryAiConfiguration cfg,
            CancellationToken cancellationToken)
        {
            if (cfg.AllowExternalAi && cfg.GeminiEnabled)
            {
                CulinaryDishCoverDto? gemini = await TryGenerateGeminiDishCoverAsync(
                    recipeName, cuisine, category, cookingMethod, cfg, cancellationToken);
                if (gemini != null) return gemini;

                CulinaryDishCoverDto? google = await TryFetchGoogleImageSearchAsync(
                    recipeName, cuisine, category, cfg, cancellationToken);
                if (google != null) return google;
            }

            return await TryFetchWikipediaDishPhotoAsync(recipeName, cuisine, category, cancellationToken);
        }

        private async Task<CulinaryDishCoverDto?> TryGenerateGeminiDishCoverAsync(
            string recipeName,
            string? cuisine,
            string? category,
            string? cookingMethod,
            SilaCulinaryAiConfiguration cfg,
            CancellationToken cancellationToken)
        {
            string? apiKey = UnprotectOrNull(cfg.ProtectedGeminiApiKey);
            if (string.IsNullOrWhiteSpace(apiKey))
            {
                return null;
            }

            string prompt =
                $"Generate a photorealistic food photograph of \"{Truncate(recipeName, 80)}\" as a plated restaurant dish. " +
                $"Cuisine: {cuisine ?? "International"}. Category: {category ?? "Main Course"}. Cooking method: {cookingMethod ?? "chef prepared"}. " +
                "Appetizing plated food, soft natural light, no text, no watermark, no logos. Square composition.";

            string[] models =
            {
                "gemini-2.5-flash-image",
                "gemini-2.5-flash-image-preview",
                "gemini-3.1-flash-image",
                "gemini-3.1-flash-lite-image",
                "gemini-nano-banana-2.1",
                "gemini-3-pro-image",
                "gemini-2.0-flash-preview-image-generation"
            };

            string[][] modalitySets =
            {
                new[] { "IMAGE" },
                new[] { "TEXT", "IMAGE" }
            };

            HttpClient client = _httpClientFactory.CreateClient();
            client.Timeout = TimeSpan.FromSeconds(120);
            foreach (string model in models)
            {
                foreach (string[] modalities in modalitySets)
                {
                    try
                    {
                        string url =
                            $"https://generativelanguage.googleapis.com/v1beta/models/{Uri.EscapeDataString(model)}:generateContent?key={Uri.EscapeDataString(apiKey)}";
                        var body = new
                        {
                            contents = new[]
                            {
                                new { parts = new[] { new { text = prompt } } }
                            },
                            generationConfig = new
                            {
                                responseModalities = modalities
                            }
                        };
                        string json = JsonSerializer.Serialize(body, CamelJson);
                        using StringContent content = new(json, Encoding.UTF8, "application/json");
                        using CancellationTokenSource cts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
                        cts.CancelAfter(TimeSpan.FromSeconds(Math.Clamp(cfg.RequestTimeoutSeconds <= 0 ? 90 : cfg.RequestTimeoutSeconds, 45, 120)));
                        using HttpResponseMessage response = await client.PostAsync(url, content, cts.Token);
                        string raw = await response.Content.ReadAsStringAsync(cts.Token);
                        if (!response.IsSuccessStatusCode)
                        {
                            _logger.LogInfo($"Gemini dish cover model {model} failed: {(int)response.StatusCode} {Truncate(raw, 220)}");
                            continue;
                        }

                        using JsonDocument doc = JsonDocument.Parse(raw);
                        if (!TryExtractGeminiInlineImage(doc.RootElement, out string dataUrl, out string mimeType))
                        {
                            _logger.LogInfo($"Gemini dish cover model {model} returned no image parts.");
                            continue;
                        }

                        return new CulinaryDishCoverDto
                        {
                            DataUrl = dataUrl,
                            MimeType = mimeType,
                            Source = "AI_GENERATED",
                            RecipeName = recipeName
                        };
                    }
                    catch (Exception ex)
                    {
                        _logger.LogInfo($"Gemini dish cover model {model} unavailable: {ex.Message}");
                    }
                }
            }

            return null;
        }

        private static readonly HashSet<string> DishPhotoStopWords = new(StringComparer.OrdinalIgnoreCase)
        {
            "a", "an", "the", "of", "and", "or", "with", "for", "to", "in", "on", "by", "from",
            "dish", "recipe", "food", "style", "plate", "plated", "photo", "image", "file", "jpg", "png",
        };

        private static readonly HashSet<string> DishPhotoGenericTokens = new(StringComparer.OrdinalIgnoreCase)
        {
            "curry", "soup", "stew", "salad", "sauce", "rice", "noodles", "pasta", "bread",
            "grilled", "fried", "baked", "roast", "roasted", "steamed", "boiled",
            "special", "house", "classic", "signature", "homemade", "fresh",
        };

        /// <summary>
        /// Only accept web photos whose title clearly matches the dish.
        /// Distinctive tokens (e.g. mango + fish) must all appear — prevents Puttu for Mango Fish Curry.
        /// </summary>
        internal static bool IsDishPhotoTitleRelevant(string recipeName, string? candidateTitle)
        {
            if (string.IsNullOrWhiteSpace(recipeName) || string.IsNullOrWhiteSpace(candidateTitle)) return false;
            string title = Regex.Replace(candidateTitle, @"^(File:|Image:)", "", RegexOptions.IgnoreCase).Trim();
            title = Regex.Replace(title, @"\.[a-z0-9]{2,5}$", "", RegexOptions.IgnoreCase);
            title = title.Replace('_', ' ').Replace('-', ' ');

            List<string> tokens = SignificantDishTokens(recipeName);
            if (tokens.Count == 0)
            {
                return title.Contains(recipeName.Trim(), StringComparison.OrdinalIgnoreCase);
            }

            string titleLower = title.ToLowerInvariant();
            if (titleLower.Contains(recipeName.Trim().ToLowerInvariant())) return true;

            List<string> distinctive = tokens
                .Where(t => !DishPhotoGenericTokens.Contains(t))
                .ToList();
            List<string> required = distinctive.Count > 0 ? distinctive : tokens;
            return required.All(t => titleLower.Contains(t.ToLowerInvariant()));
        }

        private static List<string> SignificantDishTokens(string recipeName)
        {
            return recipeName
                .Split(new[] { ' ', '-', '/', ',', '(', ')' }, StringSplitOptions.RemoveEmptyEntries)
                .Select(t => t.Trim().Trim('.', '"', '\''))
                .Where(t => t.Length >= 3 && !DishPhotoStopWords.Contains(t))
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();
        }

        private static int ScoreDishPhotoTitle(string recipeName, string? candidateTitle)
        {
            if (!IsDishPhotoTitleRelevant(recipeName, candidateTitle)) return 0;
            string title = Regex.Replace(candidateTitle ?? "", @"^(File:|Image:)", "", RegexOptions.IgnoreCase);
            title = Regex.Replace(title, @"\.[a-z0-9]{2,5}$", "", RegexOptions.IgnoreCase)
                .Replace('_', ' ')
                .Replace('-', ' ')
                .Trim()
                .ToLowerInvariant();
            string recipe = recipeName.Trim().ToLowerInvariant();
            List<string> tokens = SignificantDishTokens(recipeName);
            int hits = tokens.Count(t => title.Contains(t.ToLowerInvariant()));
            int phraseBonus = 0;
            if (title.Contains(recipe)) phraseBonus = 40;
            else if (tokens.Count >= 2 && tokens.All(t => title.Contains(t.ToLowerInvariant())))
            {
                // Prefer compact titles ("Fish Mango curry") over buffet plates with extra dishes.
                int titleWords = title.Split(' ', StringSplitOptions.RemoveEmptyEntries).Length;
                phraseBonus = Math.Max(0, 24 - Math.Max(0, titleWords - tokens.Count) * 4);
            }
            return hits * 10 + phraseBonus - Math.Min(title.Length, 60);
        }

        private async Task<CulinaryDishCoverDto?> TryFetchGoogleImageSearchAsync(
            string recipeName,
            string? cuisine,
            string? category,
            SilaCulinaryAiConfiguration cfg,
            CancellationToken cancellationToken)
        {
            string? apiKey = UnprotectOrNull(cfg.ProtectedGeminiApiKey);
            string? cx = FirstNonEmpty(
                Environment.GetEnvironmentVariable("GOOGLE_CSE_ID"),
                Environment.GetEnvironmentVariable("GOOGLE_SEARCH_ENGINE_ID"),
                _configuration["Google:SearchEngineId"],
                _configuration["Culinary:GoogleSearchEngineId"]);
            if (string.IsNullOrWhiteSpace(apiKey) || string.IsNullOrWhiteSpace(cx))
            {
                return null;
            }

            try
            {
                string query = $"\"{recipeName}\" plated food dish photo".Trim();
                string url =
                    "https://www.googleapis.com/customsearch/v1" +
                    $"?key={Uri.EscapeDataString(apiKey)}" +
                    $"&cx={Uri.EscapeDataString(cx)}" +
                    $"&q={Uri.EscapeDataString(query)}" +
                    "&searchType=image&imgType=photo&safe=active&num=6";
                HttpClient client = _httpClientFactory.CreateClient();
                using HttpResponseMessage response = await client.GetAsync(url, cancellationToken);
                string raw = await response.Content.ReadAsStringAsync(cancellationToken);
                if (!response.IsSuccessStatusCode)
                {
                    _logger.LogInfo($"Google image search failed: {(int)response.StatusCode} {Truncate(raw, 180)}");
                    return null;
                }

                using JsonDocument doc = JsonDocument.Parse(raw);
                if (!doc.RootElement.TryGetProperty("items", out JsonElement items) || items.ValueKind != JsonValueKind.Array)
                {
                    return null;
                }

                List<(int Score, string Link, string Mime, string Title)> ranked = new();
                foreach (JsonElement item in items.EnumerateArray())
                {
                    string? link = item.TryGetProperty("link", out JsonElement linkEl) ? linkEl.GetString() : null;
                    string? mime = item.TryGetProperty("mime", out JsonElement mimeEl) ? mimeEl.GetString() : "image/jpeg";
                    string title = item.TryGetProperty("title", out JsonElement titleEl) ? titleEl.GetString() ?? "" : "";
                    string snippet = item.TryGetProperty("snippet", out JsonElement snEl) ? snEl.GetString() ?? "" : "";
                    if (string.IsNullOrWhiteSpace(link)) continue;
                    string haystack = $"{title} {snippet} {link}";
                    int score = ScoreDishPhotoTitle(recipeName, haystack);
                    if (score <= 0) continue;
                    ranked.Add((score, link, mime ?? "image/jpeg", title));
                }

                foreach ((int Score, string Link, string Mime, string Title) row in ranked.OrderByDescending(r => r.Score))
                {
                    CulinaryDishCoverDto? downloaded = await TryDownloadImageAsDataUrlAsync(
                        row.Link, row.Mime, "GOOGLE_SEARCH", recipeName, cancellationToken);
                    if (downloaded != null) return downloaded;
                }
            }
            catch (Exception ex)
            {
                _logger.LogInfo($"Google image search unavailable: {ex.Message}");
            }

            return null;
        }

        private async Task<CulinaryDishCoverDto?> TryFetchWikipediaDishPhotoAsync(
            string recipeName,
            string? cuisine,
            string? category,
            CancellationToken cancellationToken)
        {
            // Prefer Commons file titles (often "Fish Mango curry.jpg") over Wikipedia article
            // thumbnails, which frequently mismatch (e.g. Puttu for Mango Fish Curry).
            CulinaryDishCoverDto? commons = await TryFetchWikimediaCommonsDishPhotoAsync(
                recipeName, cuisine, cancellationToken);
            if (commons != null) return commons;

            List<string> queries = new();
            void AddQuery(string? q)
            {
                string cleaned = (q ?? "").Trim();
                if (cleaned.Length < 2) return;
                if (queries.Any(x => string.Equals(x, cleaned, StringComparison.OrdinalIgnoreCase))) return;
                queries.Add(cleaned);
            }

            AddQuery(recipeName);
            AddQuery($"\"{recipeName}\"");
            AddQuery($"{recipeName} dish");
            AddQuery(string.Join(" ", new[] { recipeName, cuisine }.Where(s => !string.IsNullOrWhiteSpace(s))));
            // Keep distinctive tokens together — never search cuisine/category alone.
            List<string> distinctive = SignificantDishTokens(recipeName)
                .Where(t => !DishPhotoGenericTokens.Contains(t))
                .ToList();
            if (distinctive.Count >= 2)
            {
                AddQuery(string.Join(" ", distinctive));
            }

            try
            {
                HttpClient client = _httpClientFactory.CreateClient();
                if (!client.DefaultRequestHeaders.UserAgent.Any())
                {
                    client.DefaultRequestHeaders.TryAddWithoutValidation(
                        "User-Agent", "SILA-CulinaryIntelligence/1.0 (recipe-cover; contact=sila)");
                }

                List<(int Score, string Title, string ThumbUrl)> candidates = new();

                foreach (string query in queries)
                {
                    string api =
                        "https://en.wikipedia.org/w/api.php?action=query&generator=search" +
                        $"&gsrsearch={Uri.EscapeDataString(query)}" +
                        "&gsrlimit=10&prop=pageimages&piprop=thumbnail&pithumbsize=1024&format=json&origin=*";
                    using HttpResponseMessage response = await client.GetAsync(api, cancellationToken);
                    string raw = await response.Content.ReadAsStringAsync(cancellationToken);
                    if (!response.IsSuccessStatusCode) continue;

                    using JsonDocument doc = JsonDocument.Parse(raw);
                    if (!doc.RootElement.TryGetProperty("query", out JsonElement queryEl)
                        || !queryEl.TryGetProperty("pages", out JsonElement pages)
                        || pages.ValueKind != JsonValueKind.Object)
                    {
                        continue;
                    }

                    foreach (JsonProperty page in pages.EnumerateObject())
                    {
                        string pageTitle = page.Value.TryGetProperty("title", out JsonElement titleEl)
                            ? titleEl.GetString() ?? ""
                            : "";
                        int score = ScoreDishPhotoTitle(recipeName, pageTitle);
                        if (score <= 0) continue;
                        if (!page.Value.TryGetProperty("thumbnail", out JsonElement thumb)
                            || !thumb.TryGetProperty("source", out JsonElement sourceEl))
                        {
                            continue;
                        }
                        string? thumbUrl = sourceEl.GetString();
                        if (string.IsNullOrWhiteSpace(thumbUrl)) continue;
                        if (candidates.Any(c => c.ThumbUrl == thumbUrl)) continue;
                        candidates.Add((score, pageTitle, thumbUrl));
                    }
                }

                foreach ((int Score, string Title, string ThumbUrl) row in candidates.OrderByDescending(c => c.Score))
                {
                    CulinaryDishCoverDto? downloaded = await TryDownloadImageAsDataUrlAsync(
                        row.ThumbUrl, "image/jpeg", "WEB_PHOTO", recipeName, cancellationToken);
                    if (downloaded != null)
                    {
                        _logger.LogInfo($"Dish photo accepted from Wikipedia '{row.Title}' (score {row.Score}) for '{recipeName}'.");
                        return downloaded;
                    }
                }
            }
            catch (Exception ex)
            {
                _logger.LogInfo($"Wikipedia dish photo unavailable: {ex.Message}");
            }

            return null;
        }

        private async Task<CulinaryDishCoverDto?> TryFetchWikimediaCommonsDishPhotoAsync(
            string recipeName,
            string? cuisine,
            CancellationToken cancellationToken)
        {
            List<string> queries = new();
            void AddQuery(string? q)
            {
                string cleaned = (q ?? "").Trim();
                if (cleaned.Length < 2) return;
                if (queries.Any(x => string.Equals(x, cleaned, StringComparison.OrdinalIgnoreCase))) return;
                queries.Add(cleaned);
            }

            AddQuery(recipeName);
            AddQuery($"{recipeName} dish");
            List<string> distinctive = SignificantDishTokens(recipeName)
                .Where(t => !DishPhotoGenericTokens.Contains(t))
                .ToList();
            if (distinctive.Count >= 2) AddQuery(string.Join(" ", distinctive));
            if (!string.IsNullOrWhiteSpace(cuisine)) AddQuery($"{recipeName} {cuisine}");

            try
            {
                HttpClient client = _httpClientFactory.CreateClient();
                if (!client.DefaultRequestHeaders.UserAgent.Any())
                {
                    client.DefaultRequestHeaders.TryAddWithoutValidation(
                        "User-Agent", "SILA-CulinaryIntelligence/1.0 (recipe-cover; contact=sila)");
                }

                List<(int Score, string Title, string Url)> candidates = new();
                foreach (string query in queries)
                {
                    string api =
                        "https://commons.wikimedia.org/w/api.php?action=query&generator=search" +
                        $"&gsrsearch={Uri.EscapeDataString(query)}" +
                        "&gsrnamespace=6&gsrlimit=10&prop=imageinfo&iiprop=url|mime&iiurlwidth=1024&format=json&origin=*";
                    using HttpResponseMessage response = await client.GetAsync(api, cancellationToken);
                    string raw = await response.Content.ReadAsStringAsync(cancellationToken);
                    if (!response.IsSuccessStatusCode) continue;

                    using JsonDocument doc = JsonDocument.Parse(raw);
                    if (!doc.RootElement.TryGetProperty("query", out JsonElement queryEl)
                        || !queryEl.TryGetProperty("pages", out JsonElement pages)
                        || pages.ValueKind != JsonValueKind.Object)
                    {
                        continue;
                    }

                    foreach (JsonProperty page in pages.EnumerateObject())
                    {
                        string pageTitle = page.Value.TryGetProperty("title", out JsonElement titleEl)
                            ? titleEl.GetString() ?? ""
                            : "";
                        int score = ScoreDishPhotoTitle(recipeName, pageTitle);
                        if (score <= 0) continue;
                        if (!page.Value.TryGetProperty("imageinfo", out JsonElement info)
                            || info.ValueKind != JsonValueKind.Array
                            || info.GetArrayLength() == 0)
                        {
                            continue;
                        }
                        JsonElement first = info[0];
                        string? url = first.TryGetProperty("thumburl", out JsonElement thumbEl)
                            ? thumbEl.GetString()
                            : null;
                        url ??= first.TryGetProperty("url", out JsonElement urlEl) ? urlEl.GetString() : null;
                        string mime = first.TryGetProperty("mime", out JsonElement mimeEl)
                            ? mimeEl.GetString() ?? "image/jpeg"
                            : "image/jpeg";
                        if (string.IsNullOrWhiteSpace(url)) continue;
                        if (!mime.StartsWith("image/", StringComparison.OrdinalIgnoreCase) || mime.Contains("svg"))
                        {
                            continue;
                        }
                        if (candidates.Any(c => c.Url == url)) continue;
                        candidates.Add((score, pageTitle, url));
                    }
                }

                foreach ((int Score, string Title, string Url) row in candidates.OrderByDescending(c => c.Score))
                {
                    CulinaryDishCoverDto? downloaded = await TryDownloadImageAsDataUrlAsync(
                        row.Url, "image/jpeg", "WEB_PHOTO", recipeName, cancellationToken);
                    if (downloaded != null)
                    {
                        _logger.LogInfo($"Dish photo accepted from Commons '{row.Title}' (score {row.Score}) for '{recipeName}'.");
                        return downloaded;
                    }
                }
            }
            catch (Exception ex)
            {
                _logger.LogInfo($"Wikimedia Commons dish photo unavailable: {ex.Message}");
            }

            return null;
        }

        private async Task<CulinaryDishCoverDto?> TryDownloadImageAsDataUrlAsync(
            string imageUrl,
            string fallbackMime,
            string source,
            string recipeName,
            CancellationToken cancellationToken)
        {
            try
            {
                HttpClient client = _httpClientFactory.CreateClient();
                if (!client.DefaultRequestHeaders.UserAgent.Any())
                {
                    client.DefaultRequestHeaders.TryAddWithoutValidation(
                        "User-Agent", "SILA-CulinaryIntelligence/1.0 (recipe-cover; contact=sila)");
                }
                using CancellationTokenSource cts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
                cts.CancelAfter(TimeSpan.FromSeconds(25));
                using HttpResponseMessage response = await client.GetAsync(imageUrl, cts.Token);
                if (!response.IsSuccessStatusCode) return null;
                byte[] bytes = await response.Content.ReadAsByteArrayAsync(cts.Token);
                if (bytes.Length < 256 || bytes.Length > 5_000_000) return null;

                string mime = response.Content.Headers.ContentType?.MediaType ?? fallbackMime;
                if (!mime.StartsWith("image/", StringComparison.OrdinalIgnoreCase))
                {
                    mime = fallbackMime;
                }
                // Keep only common raster formats for reliable <img> rendering.
                if (!mime.Equals("image/jpeg", StringComparison.OrdinalIgnoreCase)
                    && !mime.Equals("image/jpg", StringComparison.OrdinalIgnoreCase)
                    && !mime.Equals("image/png", StringComparison.OrdinalIgnoreCase)
                    && !mime.Equals("image/webp", StringComparison.OrdinalIgnoreCase))
                {
                    return null;
                }

                return new CulinaryDishCoverDto
                {
                    DataUrl = $"data:{mime};base64,{Convert.ToBase64String(bytes)}",
                    MimeType = mime,
                    Source = source,
                    RecipeName = recipeName
                };
            }
            catch (Exception ex)
            {
                _logger.LogInfo($"Dish photo download failed for {Truncate(imageUrl, 120)}: {ex.Message}");
                return null;
            }
        }

        private static string? FirstNonEmpty(params string?[] values)
        {
            foreach (string? value in values)
            {
                if (!string.IsNullOrWhiteSpace(value)) return value.Trim();
            }
            return null;
        }

        private static bool TryExtractGeminiInlineImage(JsonElement root, out string dataUrl, out string mimeType)
        {
            dataUrl = string.Empty;
            mimeType = "image/png";
            if (!root.TryGetProperty("candidates", out JsonElement candidates) || candidates.ValueKind != JsonValueKind.Array)
            {
                return false;
            }

            foreach (JsonElement candidate in candidates.EnumerateArray())
            {
                if (!candidate.TryGetProperty("content", out JsonElement content)
                    || !content.TryGetProperty("parts", out JsonElement parts)
                    || parts.ValueKind != JsonValueKind.Array)
                {
                    continue;
                }

                foreach (JsonElement part in parts.EnumerateArray())
                {
                    if (part.TryGetProperty("thought", out JsonElement thought) && thought.ValueKind == JsonValueKind.True)
                    {
                        continue;
                    }
                    if (!part.TryGetProperty("inlineData", out JsonElement inline)
                        && !part.TryGetProperty("inline_data", out inline))
                    {
                        continue;
                    }

                    string? b64 = inline.TryGetProperty("data", out JsonElement dataEl) ? dataEl.GetString() : null;
                    if (string.IsNullOrWhiteSpace(b64) || b64.Length < 64)
                    {
                        continue;
                    }

                    string? mime = null;
                    if (inline.TryGetProperty("mimeType", out JsonElement mimeEl) || inline.TryGetProperty("mime_type", out mimeEl))
                    {
                        mime = mimeEl.GetString();
                    }
                    mimeType = string.IsNullOrWhiteSpace(mime) ? "image/png" : mime!;
                    dataUrl = $"data:{mimeType};base64,{b64}";
                    return true;
                }
            }

            return false;
        }

        private static void MergeStudioHeaderFields(CulinaryRecipeHeaderDto incoming, CulinaryRecipeHeaderDto validated)
        {
            if (incoming == null || validated == null) return;

            if (!string.IsNullOrWhiteSpace(incoming.CoverImageDataUrl))
            {
                validated.CoverImageDataUrl = incoming.CoverImageDataUrl;
                validated.CoverImageMime = incoming.CoverImageMime ?? validated.CoverImageMime;
                validated.CoverImageSource = incoming.CoverImageSource ?? validated.CoverImageSource;
            }
            if (incoming.CaloriesKcal != null) validated.CaloriesKcal = incoming.CaloriesKcal;
            if (incoming.ProteinG != null) validated.ProteinG = incoming.ProteinG;
            if (incoming.CarbsG != null) validated.CarbsG = incoming.CarbsG;
            if (incoming.FatG != null) validated.FatG = incoming.FatG;
            if (incoming.FiberG != null) validated.FiberG = incoming.FiberG;
            if (!string.IsNullOrWhiteSpace(incoming.NutritionBenefits)) validated.NutritionBenefits = incoming.NutritionBenefits;
            if (!string.IsNullOrWhiteSpace(incoming.NutritionStatus) &&
                !string.Equals(incoming.NutritionStatus, "UNAVAILABLE_OR_UNVERIFIED", StringComparison.OrdinalIgnoreCase))
            {
                validated.NutritionStatus = incoming.NutritionStatus;
            }
            if (incoming.MenuPrice != null) validated.MenuPrice = incoming.MenuPrice;
            if (!string.IsNullOrWhiteSpace(incoming.PosCode)) validated.PosCode = incoming.PosCode;
            if (incoming.TargetFoodCostPercent != null) validated.TargetFoodCostPercent = incoming.TargetFoodCostPercent;
            if (incoming.LocationIds != null) validated.LocationIds = incoming.LocationIds;
            if (incoming.OutletAssignments != null) validated.OutletAssignments = incoming.OutletAssignments;
            if (incoming.OperationalUsage != null) validated.OperationalUsage = incoming.OperationalUsage;
            if (incoming.GuestCount != null) validated.GuestCount = incoming.GuestCount;
            if (incoming.ParticipationPercent != null) validated.ParticipationPercent = incoming.ParticipationPercent;
            if (incoming.ServingsPerParticipant != null) validated.ServingsPerParticipant = incoming.ServingsPerParticipant;
            if (incoming.ProductionBufferPercent != null) validated.ProductionBufferPercent = incoming.ProductionBufferPercent;
            if (incoming.BottleSize != null) validated.BottleSize = incoming.BottleSize;
            if (!string.IsNullOrWhiteSpace(incoming.BottleUom)) validated.BottleUom = incoming.BottleUom;
            if (incoming.ServingMeasure != null) validated.ServingMeasure = incoming.ServingMeasure;
            if (!string.IsNullOrWhiteSpace(incoming.ServingMeasureUom)) validated.ServingMeasureUom = incoming.ServingMeasureUom;
        }

        private static CulinaryDishCoverDto BuildDishCoverIllustration(string recipeName, string? cuisine, string? category)
        {
            string name = string.IsNullOrWhiteSpace(recipeName) ? "Recipe" : recipeName.Trim();
            string cuisineLabel = string.IsNullOrWhiteSpace(cuisine) ? "International" : cuisine.Trim();
            string categoryLabel = string.IsNullOrWhiteSpace(category) ? "Main Course" : category.Trim();
            (string hue, string accent, string deep) = ResolveDishCoverPalette(name, cuisineLabel, categoryLabel);
            string title = System.Net.WebUtility.HtmlEncode(Truncate(name, 42));
            string sub = System.Net.WebUtility.HtmlEncode(Truncate($"{cuisineLabel} · {categoryLabel}", 48));
            string initials = System.Net.WebUtility.HtmlEncode(Truncate(name, 2).ToUpperInvariant());
            if (string.IsNullOrWhiteSpace(initials)) initials = "RC";

            string svg = $"""
                <svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024" role="img">
                  <defs>
                    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stop-color="{hue}"/>
                      <stop offset="55%" stop-color="#ffffff"/>
                      <stop offset="100%" stop-color="{accent}" stop-opacity="0.35"/>
                    </linearGradient>
                    <radialGradient id="glow" cx="70%" cy="20%" r="55%">
                      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.85"/>
                      <stop offset="100%" stop-color="{accent}" stop-opacity="0"/>
                    </radialGradient>
                  </defs>
                  <rect width="1024" height="1024" fill="url(#g)"/>
                  <rect width="1024" height="1024" fill="url(#glow)"/>
                  <circle cx="512" cy="430" r="210" fill="{hue}" stroke="{accent}" stroke-width="10"/>
                  <circle cx="512" cy="430" r="126" fill="{accent}" fill-opacity="0.18"/>
                  <text x="512" y="455" text-anchor="middle" font-family="Georgia, serif" font-size="92" font-weight="700" fill="{deep}">{initials}</text>
                  <text x="512" y="720" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="48" font-weight="700" fill="{deep}">{title}</text>
                  <text x="512" y="780" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="28" fill="{accent}">{sub}</text>
                  <text x="512" y="960" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" fill="{deep}" fill-opacity="0.55">Culinary Intelligence illustration</text>
                </svg>
                """;

            // charset=utf-8 form is more reliable than base64 SVG for <img src> in locked-down browsers.
            string dataUrl = "data:image/svg+xml;charset=utf-8," + Uri.EscapeDataString(svg);
            return new CulinaryDishCoverDto
            {
                DataUrl = dataUrl,
                MimeType = "image/svg+xml",
                Source = "AI_ILLUSTRATION",
                RecipeName = name
            };
        }

        private static (string Hue, string Accent, string Deep) ResolveDishCoverPalette(string name, string cuisine, string category)
        {
            string text = $"{name} {cuisine} {category}".ToLowerInvariant();
            if (Regex.IsMatch(text, @"chicken|butter|tikka|curry|masala|mango")) return ("#fff1e8", "#c45f3a", "#7a2e14");
            if (Regex.IsMatch(text, @"fish|seafood|salmon|prawn|shrimp")) return ("#e8f5ff", "#2f7fb8", "#123f63");
            if (Regex.IsMatch(text, @"salad|veg|green|herb")) return ("#eaf8ef", "#2f9e6d", "#145239");
            if (Regex.IsMatch(text, @"dessert|cake|sweet|chocolate|ice")) return ("#ffeaf4", "#c44f86", "#6d2348");
            if (Regex.IsMatch(text, @"drink|beverage|cocktail|mocktail|juice")) return ("#e8f7ff", "#1f8fbf", "#0c4c6b");
            return ("#eef6ff", "#3b7cc9", "#1d446f");
        }

        private static string CsvCell(string? value)
        {
            string s = value ?? string.Empty;
            if (s.StartsWith("=") || s.StartsWith("+") || s.StartsWith("-") || s.StartsWith("@"))
            {
                s = "'" + s;
            }
            return "\"" + s.Replace("\"", "\"\"") + "\"";
        }

        private sealed class PythonAiMetadata
        {
            [JsonPropertyName("provider")] public string Provider { get; set; } = string.Empty;
            [JsonPropertyName("model")] public string Model { get; set; } = string.Empty;
            [JsonPropertyName("prompt_version")] public string PromptVersion { get; set; } = string.Empty;
            [JsonPropertyName("generation_reference")] public string GenerationReference { get; set; } = string.Empty;
            [JsonPropertyName("validation_status")] public string ValidationStatus { get; set; } = "VALID";
            [JsonPropertyName("input_tokens")] public int InputTokens { get; set; }
            [JsonPropertyName("output_tokens")] public int OutputTokens { get; set; }
            [JsonPropertyName("total_tokens")] public int TotalTokens { get; set; }
            [JsonPropertyName("estimated_cost_usd")] public decimal? EstimatedCostUsd { get; set; }
            [JsonPropertyName("latency_ms")] public int LatencyMs { get; set; }
            [JsonPropertyName("used_fallback")] public bool UsedFallback { get; set; }
            [JsonPropertyName("validation_retries")] public int ValidationRetries { get; set; }
        }

        private sealed class PythonUsage
        {
            [JsonPropertyName("input_tokens")] public int InputTokens { get; set; }
            [JsonPropertyName("output_tokens")] public int OutputTokens { get; set; }
            [JsonPropertyName("total_tokens")] public int TotalTokens { get; set; }
            [JsonPropertyName("estimated_cost_usd")] public decimal? EstimatedCostUsd { get; set; }
            [JsonPropertyName("latency_ms")] public int LatencyMs { get; set; }
            [JsonPropertyName("validation_retries")] public int ValidationRetries { get; set; }
        }

        private sealed class PythonGenerateResponse
        {
            [JsonPropertyName("payload")] public CulinaryStructuredRecipePayloadDto? Payload { get; set; }
            [JsonPropertyName("recipe")] public CulinaryStructuredRecipePayloadDto? Recipe { get; set; }
            [JsonPropertyName("ai_metadata")] public PythonAiMetadata? AiMetadata { get; set; }
            [JsonPropertyName("validation_warnings")] public List<CulinaryValidationWarningDto> ValidationWarnings { get; set; } = new();
            [JsonPropertyName("validation_status")] public string ValidationStatus { get; set; } = "VALID_WITH_CHEF_REVIEW";
            [JsonPropertyName("used_fallback")] public bool UsedFallback { get; set; }
            [JsonPropertyName("usage")] public PythonUsage? Usage { get; set; }

            public PythonUsage ResolveUsage()
            {
                if (Usage != null
                    && (Usage.InputTokens > 0 || Usage.OutputTokens > 0 || Usage.TotalTokens > 0 || Usage.LatencyMs > 0))
                {
                    return Usage;
                }

                if (AiMetadata == null) return Usage ?? new PythonUsage();
                return new PythonUsage
                {
                    InputTokens = AiMetadata.InputTokens,
                    OutputTokens = AiMetadata.OutputTokens,
                    TotalTokens = AiMetadata.TotalTokens > 0
                        ? AiMetadata.TotalTokens
                        : AiMetadata.InputTokens + AiMetadata.OutputTokens,
                    EstimatedCostUsd = AiMetadata.EstimatedCostUsd,
                    LatencyMs = AiMetadata.LatencyMs,
                    ValidationRetries = AiMetadata.ValidationRetries
                };
            }
        }

        private sealed class PythonRefineResponse
        {
            [JsonPropertyName("proposed_payload")] public CulinaryStructuredRecipePayloadDto? ProposedPayload { get; set; }
            [JsonPropertyName("proposed_recipe")] public CulinaryStructuredRecipePayloadDto? ProposedRecipe { get; set; }
            [JsonPropertyName("ai_metadata")] public PythonAiMetadata? AiMetadata { get; set; }
            [JsonPropertyName("diff_summary")] public List<CulinaryRecipeDiffItemDto> DiffSummary { get; set; } = new();
            [JsonPropertyName("validation_warnings")] public List<CulinaryValidationWarningDto> ValidationWarnings { get; set; } = new();
            [JsonPropertyName("provider")] public string Provider { get; set; } = string.Empty;
            [JsonPropertyName("model")] public string Model { get; set; } = string.Empty;
            [JsonPropertyName("used_fallback")] public bool UsedFallback { get; set; }
            [JsonPropertyName("usage")] public PythonUsage? Usage { get; set; }
            [JsonPropertyName("summary_message")] public string SummaryMessage { get; set; } = string.Empty;

            public PythonUsage ResolveUsage()
            {
                if (Usage != null
                    && (Usage.InputTokens > 0 || Usage.OutputTokens > 0 || Usage.TotalTokens > 0 || Usage.LatencyMs > 0))
                {
                    return Usage;
                }

                if (AiMetadata == null) return Usage ?? new PythonUsage();
                return new PythonUsage
                {
                    InputTokens = AiMetadata.InputTokens,
                    OutputTokens = AiMetadata.OutputTokens,
                    TotalTokens = AiMetadata.TotalTokens > 0
                        ? AiMetadata.TotalTokens
                        : AiMetadata.InputTokens + AiMetadata.OutputTokens,
                    EstimatedCostUsd = AiMetadata.EstimatedCostUsd,
                    LatencyMs = AiMetadata.LatencyMs,
                    ValidationRetries = AiMetadata.ValidationRetries
                };
            }
        }

        private sealed class PythonValidationResponse
        {
            [JsonPropertyName("validation_status")] public string ValidationStatus { get; set; } = "VALID_WITH_CHEF_REVIEW";
            [JsonPropertyName("warnings")] public List<CulinaryValidationWarningDto> Warnings { get; set; } = new();
            [JsonPropertyName("recipe")] public CulinaryStructuredRecipePayloadDto Recipe { get; set; } = new();
        }
    }
}
