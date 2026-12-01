using Buyer.Application.Features.Commands.SubmitSilaRecipe;
using Buyer.Application.Features.Commands.UpdateSilaRecipe;
using Buyer.Domain.Common;
using Buyer.Domain.Dtos;
using Buyer.Domain.Entities;
using Buyer.Infrastructure.Contracts.IRepository;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SharedKernel.ExceptionHandler;
using SharedKernel.LoggerServices;

namespace Buyer.Application.Features.Shared
{
    /// <summary>
    /// Chef-initiated Smart Ingredient Swap: preview cost, recommend alternatives (deterministic eligibility + approved rules),
    /// apply permanent (new recipe version + optional submit), temporary/location overrides (audit record without master overwrite),
    /// bulk impact, and Ingredient Intelligence summaries. Reuses Update/Submit recipe use cases and SilaSubstitutionContext.
    /// </summary>
    public static class SilaIngredientSwapEngine
    {
        public const string SCOPE_TEMPORARY = "TEMPORARY";
        public const string SCOPE_LOCATION = "LOCATION";
        public const string SCOPE_PERMANENT = "PERMANENT";
        public const string STATUS_ACTIVE = "ACTIVE";
        public const string STATUS_PENDING = "PENDING_APPROVAL";
        public const string STATUS_DRAFT = "DRAFT";
        public const string STATUS_REJECTED = "REJECTED";
        public const string STATUS_EXPIRED = "EXPIRED";
        public const string STATUS_CANCELLED = "CANCELLED";
        public const string STATUS_RESTORED = "RESTORED";

        public static async Task<List<SilaSwapIngredientLineDto>> GetRecipeIngredientsAsync(
            IRepositoryWrapper repository, ILoggerManager logger, Guid buyerId, Guid recipeId, Guid? propertyId, CancellationToken ct)
        {
            Recipe recipe = await SilaRecipeRules.GetTrackedAsync(repository, logger, buyerId, recipeId);
            int version = recipe.Status == Common.SILA_RECIPE_APPROVED || recipe.ActiveVersion <= 0
                ? (recipe.ActiveVersion > 0 ? recipe.ActiveVersion : recipe.Version)
                : recipe.Version;
            if (recipe.Status == Common.SILA_RECIPE_DRAFT || recipe.Status == Common.SILA_RECIPE_PENDING_APPROVAL || recipe.Status == Common.SILA_RECIPE_REJECTED)
            {
                version = recipe.Version;
            }

            List<RecipeIngredient> lines = await repository.RecipeIngredient
                .FindByCondition(x => x.RecipeId == recipeId && x.Version == version && x.IsActive)
                .OrderBy(x => x.Sequence)
                .ToListAsync(ct);
            List<Guid> materialIds = lines.Where(x => x.MaterialId != null).Select(x => x.MaterialId!.Value).Distinct().ToList();
            Dictionary<Guid, ItemBuyerMaster> materials = await repository.ItemBuyerMaster
                .FindByCondition(x => x.BuyerId == buyerId && materialIds.Contains(x.Id))
                .ToDictionaryAsync(x => x.Id, ct);
            HashSet<Guid> approvedOriginals = (await repository.ApprovedIngredientSubstitution
                .FindByCondition(x => x.BuyerId == buyerId && x.IsActive && x.ApprovalStatus == "APPROVED"
                    && materialIds.Contains(x.OriginalMaterialId)
                    && (x.EffectiveFrom == null || x.EffectiveFrom <= DateTime.UtcNow)
                    && (x.EffectiveTo == null || x.EffectiveTo >= DateTime.UtcNow))
                .Select(x => x.OriginalMaterialId)
                .ToListAsync(ct)).ToHashSet();

            Dictionary<Guid, decimal> available = new();
            if (propertyId != null && materialIds.Count > 0)
            {
                SilaSubstitutionContext context = await SilaSubstitutionContext.LoadAsync(repository, buyerId, new List<Recipe> { recipe }, ct);
                foreach (Guid materialId in materialIds)
                {
                    available[materialId] = context.Available(propertyId.Value, materialId);
                }
            }

            return lines.Select(line =>
            {
                ItemBuyerMaster? material = line.MaterialId != null && materials.TryGetValue(line.MaterialId.Value, out ItemBuyerMaster? m) ? m : null;
                return new SilaSwapIngredientLineDto
                {
                    IngredientId = line.Id,
                    MaterialId = line.MaterialId,
                    SubRecipeId = line.SubRecipeId,
                    ItemCode = line.ItemCode,
                    ItemName = line.ItemName,
                    MaterialGroup = material?.MaterialGroup,
                    Quantity = line.Quantity,
                    Uom = line.Uom,
                    UnitCost = line.UnitCost,
                    ExtendedCost = line.Cost,
                    Currency = recipe.Currency,
                    AvailableStock = line.MaterialId != null && available.TryGetValue(line.MaterialId.Value, out decimal qty) ? qty : null,
                    HasApprovedSubstitute = line.MaterialId != null && approvedOriginals.Contains(line.MaterialId.Value),
                    IsSubRecipe = line.SubRecipeId != null
                };
            }).ToList();
        }

        public static async Task<List<SilaSwapRecommendationDto>> RecommendAsync(
            IRepositoryWrapper repository, ILoggerManager logger, Guid buyerId, SilaSwapRecommendRequestDto request, CancellationToken ct)
        {
            Recipe recipe = await SilaRecipeRules.GetTrackedAsync(repository, logger, buyerId, request.RecipeId);
            SilaSubstitutionContext context = await SilaSubstitutionContext.LoadAsync(repository, buyerId, new List<Recipe> { recipe }, ct);
            RecipeIngredient? ingredient = context.IngredientsOf(recipe.Id).FirstOrDefault(x => x.MaterialId == request.OriginalMaterialId);
            if (ingredient == null)
            {
                throw new BadRequestCustomException("Ingredient not found on the recipe.", "Pick an ingredient from the current recipe version.");
            }

            Guid propertyId = await ResolvePropertyIdAsync(repository, buyerId, request.PropertyId, request.LocationId, recipe.Id, context, ct);
            List<ApprovedIngredientSubstitution> rules = await LoadApplicableRulesAsync(repository, buyerId, request.OriginalMaterialId, recipe, propertyId, request.LocationId, ct);
            List<SilaSubstitutionCandidate> candidates = context.Candidates(recipe.Id, ingredient, propertyId);
            ItemBuyerMaster? current = context.MaterialOf(request.OriginalMaterialId);

            Dictionary<Guid, SilaSwapRecommendationDto> byId = new();
            foreach (ApprovedIngredientSubstitution rule in rules)
            {
                ItemBuyerMaster? replacement = await repository.ItemBuyerMaster.FindFirstByConditionAsync(
                    x => x.Id == rule.ReplacementMaterialId && x.BuyerId == buyerId && x.IsActive);
                if (replacement == null || current == null) continue;
                SilaSubstitutionCandidate? line = context.CopyLine(ingredient, current, replacement);
                if (line == null) continue;
                decimal qty = Math.Round(ingredient.Quantity * rule.Ratio, 4);
                line.Quantity = qty;
                line.LineCost = Math.Round((replacement.UnitCost ?? 0) * (SilaRecipeReadiness.TryToBase(replacement, qty, line.Uom, context.ConversionsOf(replacement.Id)) ?? 0), 4);
                line.CostDelta = line.LineCost - ingredient.Cost;
                line.Available = context.Available(propertyId, replacement.Id);
                byId[replacement.Id] = ToRecommendation(line, "APPROVED_SUBSTITUTE", true, rule.Ratio, rule.AllergenValidation, rule.DietaryValidation,
                    "Approved substitution rule.", "Matched an approved tenant substitution rule.", rule.AllergenValidation == "UNKNOWN" || rule.DietaryValidation == "UNKNOWN"
                        ? new List<string> { "Allergen or dietary validation is UNKNOWN — treated as not confirmed safe." }
                        : new List<string>());
            }

            foreach (SilaSubstitutionCandidate candidate in candidates)
            {
                if (byId.ContainsKey(candidate.Material.Id)) continue;
                byId[candidate.Material.Id] = ToRecommendation(candidate, "BEST_OVERALL", false, null, "UNKNOWN", "UNKNOWN",
                    "Same material group, priced, in stock, convertible UOM.",
                    "Deterministic eligibility: group match + stock + UOM conversion. No invented compatibility score.",
                    new List<string> { "Culinary / allergen profile not fully validated for this candidate." });
            }

            IEnumerable<SilaSwapRecommendationDto> ranked = byId.Values;
            string mode = (request.Mode ?? "BEST_OVERALL").Trim().ToUpperInvariant();
            ranked = mode switch
            {
                "LOWEST_COST" => ranked.OrderBy(x => x.LineCost ?? decimal.MaxValue).ThenByDescending(x => x.AvailableStock),
                "AVAILABLE_IN_STORE" => ranked.Where(x => x.AvailableStock > 0).OrderByDescending(x => x.AvailableStock).ThenBy(x => Math.Abs(x.CostDelta ?? 0)),
                "SAME_BRAND" => ranked.Where(x => BrandsMatch(current?.ProductType, x.Brand)).OrderByDescending(x => x.IsApprovedSubstitute).ThenBy(x => Math.Abs(x.CostDelta ?? 0)),
                "ALTERNATIVE_BRAND" => ranked.Where(x => !string.IsNullOrWhiteSpace(current?.ProductType) && !BrandsMatch(current?.ProductType, x.Brand)).OrderByDescending(x => x.AvailableStock),
                "APPROVED_SUBSTITUTE" => ranked.Where(x => x.IsApprovedSubstitute).OrderBy(x => Math.Abs(x.CostDelta ?? 0)),
                "REDUCE_WASTE" => ranked.Where(x => x.AvailableStock > 0).OrderByDescending(x => x.AvailableStock).ThenBy(x => x.UnitCost ?? decimal.MaxValue),
                "NUTRITIONAL" or "DIETARY" => ranked.Where(x => x.IsApprovedSubstitute || x.DietaryValidation != "UNKNOWN")
                    .OrderByDescending(x => x.IsApprovedSubstitute).ThenBy(x => Math.Abs(x.CostDelta ?? 0)),
                _ => ranked.OrderByDescending(x => x.IsApprovedSubstitute).ThenByDescending(x => x.AvailableStock).ThenBy(x => Math.Abs(x.CostDelta ?? 0))
            };

            int limit = Math.Clamp(request.Limit <= 0 ? 5 : request.Limit, 1, 20);
            List<SilaSwapRecommendationDto> result = ranked.Take(limit).ToList();
            foreach (SilaSwapRecommendationDto item in result)
            {
                item.Mode = mode;
            }

            return result;
        }

        public static async Task<SilaSwapPreviewDto> PreviewAsync(
            IRepositoryWrapper repository, ILoggerManager logger, Guid buyerId, SilaSwapPreviewRequestDto request, CancellationToken ct)
        {
            Recipe recipe = await SilaRecipeRules.GetTrackedAsync(repository, logger, buyerId, request.RecipeId);
            EnsureCanSwap(logger, recipe, request.Scope);
            SilaSubstitutionContext context = await SilaSubstitutionContext.LoadAsync(repository, buyerId, new List<Recipe> { recipe }, ct);
            RecipeIngredient ingredient = context.IngredientsOf(recipe.Id).FirstOrDefault(x => x.MaterialId == request.OriginalMaterialId)
                ?? throw new BadRequestCustomException("Ingredient not found on the recipe.", "Pick an ingredient from the current recipe version.");
            ItemBuyerMaster current = context.MaterialOf(request.OriginalMaterialId)
                ?? throw new BadRequestCustomException("Original material not found.", "Choose a material ingredient (not only a sub-recipe).");
            ItemBuyerMaster replacement = await repository.ItemBuyerMaster.FindFirstByConditionAsync(
                x => x.Id == request.ReplacementMaterialId && x.BuyerId == buyerId && x.IsActive)
                ?? throw new NotFoundCustomException("Replacement material not found.", "Search Material Master for an authorized material.");

            if (replacement.Id == current.Id)
            {
                throw new BadRequestCustomException("Replacement must differ from the current ingredient.", "Choose a different material.");
            }

            Guid propertyId = await ResolvePropertyIdAsync(repository, buyerId, request.PropertyId, request.LocationId, recipe.Id, context, ct);
            List<ApprovedIngredientSubstitution> rules = await LoadApplicableRulesAsync(repository, buyerId, current.Id, recipe, propertyId, request.LocationId, ct);
            ApprovedIngredientSubstitution? matchedRule = rules.FirstOrDefault(x => x.ReplacementMaterialId == replacement.Id)
                ?? (request.RuleId != null ? rules.FirstOrDefault(x => x.Id == request.RuleId) : null);

            SilaSubstitutionCandidate? converted = context.CopyLine(ingredient, current, replacement);
            bool manualQuantityRequired = converted == null;
            decimal qty = request.ReplacementQuantity
                ?? (matchedRule != null ? Math.Round(ingredient.Quantity * matchedRule.Ratio, 4) : converted?.Quantity ?? ingredient.Quantity);
            string uom = string.IsNullOrWhiteSpace(request.ReplacementUom)
                ? (converted?.Uom ?? ingredient.Uom)
                : request.ReplacementUom.Trim().ToUpperInvariant();
            if (qty <= 0)
            {
                throw new BadRequestCustomException("Replacement quantity must be greater than zero.", "Enter a positive quantity.");
            }

            decimal? baseQty = SilaRecipeReadiness.TryToBase(replacement, qty, uom, context.ConversionsOf(replacement.Id));
            if (baseQty == null)
            {
                manualQuantityRequired = true;
            }

            decimal lineCost = Math.Round((replacement.UnitCost ?? 0) * (baseQty ?? 0), 4);
            decimal before = context.ActiveCostOf(recipe.Id);
            decimal after = Math.Round(before - ingredient.Cost + lineCost, 4);
            decimal available = context.Available(propertyId, replacement.Id);
            List<string> blocking = new();
            List<string> messages = new();
            if (replacement.UnitCost == null || replacement.UnitCost <= 0)
            {
                messages.Add("Replacement has no approved unit cost — cost impact is incomplete.");
            }

            if (manualQuantityRequired)
            {
                messages.Add("UOM conversion is unavailable; confirm the replacement quantity manually. Do not assume 1 g = 1 ml.");
            }

            string allergen = matchedRule?.AllergenValidation ?? "UNKNOWN";
            string dietary = matchedRule?.DietaryValidation ?? "UNKNOWN";
            if (allergen == "UNKNOWN")
            {
                messages.Add("Allergen information is UNKNOWN — not treated as safe.");
            }

            if (allergen == "FAIL" || dietary == "FAIL")
            {
                blocking.Add("Replacement fails allergen or dietary validation.");
            }

            if (request.Scope == SCOPE_LOCATION && request.LocationId == null)
            {
                blocking.Add("Location-specific swap requires a location.");
            }

            if (request.Scope == SCOPE_TEMPORARY && request.EffectiveFrom == null && request.EffectiveTo == null)
            {
                messages.Add("Temporary swap should set an effective date range when known.");
            }

            bool approvalRequired = recipe.Status == Common.SILA_RECIPE_APPROVED && request.Scope == SCOPE_PERMANENT && request.SubmitForApproval;
            decimal serving = recipe.ServingQty <= 0 ? 1 : recipe.ServingQty;

            return new SilaSwapPreviewDto
            {
                RecipeId = recipe.Id,
                RecipeCode = recipe.RecipeCode,
                RecipeName = recipe.Name,
                RecipeStatus = recipe.Status,
                ActiveVersion = recipe.ActiveVersion,
                LatestVersion = recipe.Version,
                Currency = recipe.Currency,
                Current = new SilaSwapIngredientLineDto
                {
                    IngredientId = ingredient.Id,
                    MaterialId = current.Id,
                    ItemCode = current.MaterialCode,
                    ItemName = current.Description,
                    MaterialGroup = current.MaterialGroup,
                    Quantity = ingredient.Quantity,
                    Uom = ingredient.Uom,
                    UnitCost = ingredient.UnitCost,
                    ExtendedCost = ingredient.Cost,
                    Currency = recipe.Currency,
                    AvailableStock = context.Available(propertyId, current.Id),
                    HasApprovedSubstitute = matchedRule != null || rules.Count > 0
                },
                Replacement = new SilaSwapRecommendationDto
                {
                    MaterialId = replacement.Id,
                    MaterialCode = replacement.MaterialCode,
                    Description = replacement.Description,
                    MaterialGroup = replacement.MaterialGroup,
                    Brand = replacement.ProductType,
                    BaseUom = UomConverter.BaseUomOf(replacement),
                    UnitCost = replacement.UnitCost,
                    Currency = recipe.Currency,
                    AvailableStock = available,
                    SuggestedQuantity = qty,
                    SuggestedUom = uom,
                    LineCost = lineCost,
                    CostDelta = lineCost - ingredient.Cost,
                    IsApprovedSubstitute = matchedRule != null,
                    ApprovedRatio = matchedRule?.Ratio,
                    RecommendationReason = matchedRule != null ? "Approved substitution rule." : "Material Master selection.",
                    CulinaryEvidence = matchedRule != null ? "Tenant-approved rule." : "Manual selection — culinary suitability not scored.",
                    AllergenValidation = allergen,
                    DietaryValidation = dietary,
                    ApprovalRequired = approvalRequired,
                    Mode = request.RecommendationMode,
                    DataLimitations = messages.ToList()
                },
                RecipeCostBefore = before,
                RecipeCostAfter = after,
                CostDelta = after - before,
                SavingPerPortion = Math.Round((before - after) / serving, 4),
                CostChangePercent = before == 0 ? null : Math.Round((after - before) / before * 100m, 2),
                ServingQty = recipe.ServingQty,
                ConversionConfirmed = !manualQuantityRequired,
                ManualQuantityRequired = manualQuantityRequired,
                StockSufficient = available >= (baseQty ?? 0),
                ApprovalRequired = approvalRequired,
                Scope = NormalizeScope(request.Scope),
                ValidationMessages = messages,
                BlockingIssues = blocking,
                PriceSource = replacement.UnitCost == null ? "MISSING" : "MATERIAL_UNIT_COST",
                PosCode = recipe.PosCode,
                PosMappingPreserved = true
            };
        }

        public static async Task<SilaSwapApplyResultDto> ApplyAsync(
            IRepositoryWrapper repository,
            ILoggerManager logger,
            IMediator mediator,
            Guid organizationId,
            Guid buyerId,
            Guid userId,
            Guid roleId,
            SilaSwapPreviewRequestDto request,
            CancellationToken ct)
        {
            SilaSwapPreviewDto preview = await PreviewAsync(repository, logger, buyerId, request, ct);
            if (preview.BlockingIssues.Count > 0)
            {
                throw new BadRequestCustomException("Swap blocked.", string.Join(" ", preview.BlockingIssues));
            }

            Recipe recipe = await SilaRecipeRules.GetTrackedAsync(repository, logger, buyerId, request.RecipeId);
            string scope = NormalizeScope(request.Scope);
            string swapNumber = await DocumentNumber.NextAsync(repository, buyerId, DocumentNumber.INGREDIENT_SWAP, 6, ct);
            IngredientSwapRecord record = new IngredientSwapRecord
            {
                Id = Guid.NewGuid(),
                BuyerId = buyerId,
                SwapNumber = swapNumber,
                RecipeId = recipe.Id,
                OriginalRecipeVersion = recipe.ActiveVersion > 0 ? recipe.ActiveVersion : recipe.Version,
                OriginalMaterialId = request.OriginalMaterialId,
                ReplacementMaterialId = request.ReplacementMaterialId,
                OriginalQuantity = preview.Current.Quantity,
                OriginalUom = preview.Current.Uom,
                ReplacementQuantity = preview.Replacement.SuggestedQuantity,
                ReplacementUom = preview.Replacement.SuggestedUom,
                Scope = scope,
                PropertyId = request.PropertyId,
                LocationId = request.LocationId,
                EffectiveFrom = request.EffectiveFrom ?? (scope == SCOPE_TEMPORARY ? DateTime.UtcNow.Date : null),
                EffectiveTo = request.EffectiveTo,
                Reason = Truncate(request.Reason, 500),
                OriginalLineCost = preview.Current.ExtendedCost,
                ReplacementLineCost = preview.Replacement.LineCost,
                RecipeCostBefore = preview.RecipeCostBefore,
                RecipeCostAfter = preview.RecipeCostAfter,
                RequestedBy = userId,
                Status = STATUS_DRAFT,
                ProposalId = request.ProposalId,
                RuleId = request.RuleId,
                RecommendationMode = request.RecommendationMode,
                FromAiRecommendation = request.FromAiRecommendation,
                EvidenceJson = Truncate(preview.Replacement.CulinaryEvidence, 1000),
                IsActive = true
            };

            bool submitted = false;
            if (scope == SCOPE_PERMANENT || recipe.Status == Common.SILA_RECIPE_DRAFT)
            {
                SilaSubstitutionContext context = await SilaSubstitutionContext.LoadAsync(repository, buyerId, new List<Recipe> { recipe }, ct);
                Dictionary<Guid, SilaSubstitutionCandidate> chosen = new()
                {
                    [request.OriginalMaterialId] = new SilaSubstitutionCandidate
                    {
                        Material = await repository.ItemBuyerMaster.FindFirstByConditionAsync(x => x.Id == request.ReplacementMaterialId && x.BuyerId == buyerId)
                            ?? throw new NotFoundCustomException("Replacement material not found.", "Choose an authorized material."),
                        Available = preview.Replacement.AvailableStock,
                        Quantity = preview.Replacement.SuggestedQuantity,
                        Uom = preview.Replacement.SuggestedUom,
                        BaseQuantity = preview.Replacement.SuggestedQuantity,
                        LineCost = preview.Replacement.LineCost ?? 0,
                        CostDelta = preview.Replacement.CostDelta ?? 0
                    }
                };
                SilaRecipeWriteDto draft = SilaSubstitutionDraft.BuildWriteRequest(context, recipe, chosen);
                // Override quantity/uom with preview values (ratio / manual).
                foreach (SilaRecipeIngredientWriteDto line in draft.Ingredients.Where(x => x.MaterialId == request.ReplacementMaterialId))
                {
                    line.Quantity = preview.Replacement.SuggestedQuantity;
                    line.Uom = preview.Replacement.SuggestedUom;
                }

                await mediator.Send(new UpdateSilaRecipeCommand
                {
                    OrganizationId = organizationId,
                    UserId = userId,
                    RoleId = roleId,
                    RecipeId = recipe.Id,
                    Request = draft
                }, ct);

                recipe = await SilaRecipeRules.GetTrackedAsync(repository, logger, buyerId, request.RecipeId);
                record.RevisedRecipeVersion = recipe.Version;

                if (request.SubmitForApproval && recipe.Status == Common.SILA_RECIPE_DRAFT && recipe.ActiveVersion > 0)
                {
                    await SilaSubstitutionDraft.EnsureSubmittableAsync(repository, logger, buyerId, recipe, chosen, ct);
                    await mediator.Send(new SubmitSilaRecipeCommand
                    {
                        OrganizationId = organizationId,
                        UserId = userId,
                        RoleId = roleId,
                        RecipeId = recipe.Id
                    }, ct);
                    submitted = true;
                    record.Status = STATUS_PENDING;
                }
                else if (recipe.Status == Common.SILA_RECIPE_DRAFT && recipe.ActiveVersion <= 0)
                {
                    record.Status = STATUS_DRAFT;
                }
                else
                {
                    record.Status = submitted ? STATUS_PENDING : STATUS_DRAFT;
                }
            }
            else
            {
                // Temporary / location: do not overwrite master recipe; activate operational override record.
                record.Status = STATUS_ACTIVE;
                InventoryLedger ledger = new InventoryLedger(repository, buyerId, userId);
                ledger.AddEvent(Common.SILA_REF_RECIPE, recipe.Id, "INGREDIENT_SWAP_TEMPORARY",
                    $"{scope} swap {currentCode(preview)} → {preview.Replacement.MaterialCode} ({record.SwapNumber}).");
            }

            repository.IngredientSwapRecord.Create(record);
            await repository.SaveAsync();

            preview.LatestVersion = recipe.Version;
            return new SilaSwapApplyResultDto
            {
                SwapId = record.Id,
                SwapNumber = record.SwapNumber,
                RecipeId = recipe.Id,
                RecipeCode = recipe.RecipeCode,
                RevisedRecipeVersion = record.RevisedRecipeVersion,
                Status = record.Status,
                Scope = record.Scope,
                SubmittedForApproval = submitted,
                Preview = preview
            };
        }

        public static async Task<SilaBulkSwapPreviewDto> BulkPreviewAsync(
            IRepositoryWrapper repository, ILoggerManager logger, Guid buyerId, SilaBulkSwapRequestDto request, CancellationToken ct)
        {
            List<Recipe> recipes = await repository.Recipe
                .FindByCondition(x => x.BuyerId == buyerId && x.IsActive && x.Status != Common.SILA_RECIPE_INACTIVE
                    && (request.RecipeIds == null || request.RecipeIds.Count == 0 || request.RecipeIds.Contains(x.Id))
                    && (string.IsNullOrWhiteSpace(request.RecipeCategory) || x.Category == request.RecipeCategory))
                .ToListAsync(ct);

            SilaSubstitutionContext context = await SilaSubstitutionContext.LoadAsync(repository, buyerId, recipes, ct);
            List<SilaBulkSwapRecipeImpactDto> impacts = new();
            HashSet<Guid> sharedSubs = new();
            decimal ratio = request.ReplacementRatio is > 0 ? request.ReplacementRatio.Value : 1m;

            foreach (Recipe recipe in recipes)
            {
                RecipeIngredient? direct = context.IngredientsOf(recipe.Id).FirstOrDefault(x => x.MaterialId == request.OriginalMaterialId);
                if (direct == null)
                {
                    // Indirect via sub-recipe: mark shared sub-recipe for controlled change (do not auto-apply twice).
                    foreach (RecipeIngredient line in context.IngredientsOf(recipe.Id).Where(x => x.SubRecipeId != null))
                    {
                        Recipe? sub = context.RecipeOf(line.SubRecipeId!.Value);
                        if (sub == null) continue;
                        if (context.IngredientsOf(sub.Id).Any(x => x.MaterialId == request.OriginalMaterialId))
                        {
                            sharedSubs.Add(sub.Id);
                            impacts.Add(new SilaBulkSwapRecipeImpactDto
                            {
                                RecipeId = recipe.Id,
                                RecipeCode = recipe.RecipeCode,
                                RecipeName = recipe.Name,
                                ViaSubRecipe = true,
                                SharedSubRecipeId = sub.Id,
                                SharedSubRecipeCode = sub.RecipeCode,
                                Eligible = false,
                                ValidationStatus = "SHARED_SUB_RECIPE",
                                Issues = { $"Change sub-recipe {sub.RecipeCode} once; do not duplicate across parents." }
                            });
                        }
                    }
                    continue;
                }

                decimal proposedQty = Math.Round(direct.Quantity * ratio, 4);
                decimal before = context.ActiveCostOf(recipe.Id);
                ItemBuyerMaster? replacement = await repository.ItemBuyerMaster.FindFirstByConditionAsync(
                    x => x.Id == request.ReplacementMaterialId && x.BuyerId == buyerId && x.IsActive);
                ItemBuyerMaster? current = context.MaterialOf(request.OriginalMaterialId);
                decimal after = before;
                List<string> issues = new();
                bool eligible = replacement != null && current != null;
                if (eligible)
                {
                    SilaSubstitutionCandidate? line = context.CopyLine(direct, current!, replacement!);
                    if (line == null)
                    {
                        issues.Add("UOM conversion unavailable — confirm quantity manually before apply.");
                    }
                    else
                    {
                        line.Quantity = proposedQty;
                        decimal? baseQty = SilaRecipeReadiness.TryToBase(replacement!, proposedQty, line.Uom, context.ConversionsOf(replacement!.Id));
                        decimal lineCost = Math.Round((replacement!.UnitCost ?? 0) * (baseQty ?? 0), 4);
                        after = Math.Round(before - direct.Cost + lineCost, 4);
                    }
                }
                else
                {
                    issues.Add("Replacement material unavailable.");
                    eligible = false;
                }

                decimal serving = recipe.ServingQty <= 0 ? 1 : recipe.ServingQty;
                impacts.Add(new SilaBulkSwapRecipeImpactDto
                {
                    RecipeId = recipe.Id,
                    RecipeCode = recipe.RecipeCode,
                    RecipeName = recipe.Name,
                    CurrentQuantity = direct.Quantity,
                    CurrentUom = direct.Uom,
                    ProposedQuantity = proposedQty,
                    ProposedUom = string.IsNullOrWhiteSpace(request.ReplacementUom) ? direct.Uom : request.ReplacementUom!,
                    CurrentPortionCost = Math.Round(before / serving, 4),
                    RevisedPortionCost = Math.Round(after / serving, 4),
                    CostVariance = Math.Round(after - before, 4),
                    Eligible = eligible && issues.Count == 0,
                    ValidationStatus = eligible && issues.Count == 0 ? "OK" : "REVIEW",
                    Issues = issues
                });
            }

            return new SilaBulkSwapPreviewDto
            {
                OriginalMaterialId = request.OriginalMaterialId,
                ReplacementMaterialId = request.ReplacementMaterialId,
                AffectedRecipeCount = impacts.Select(x => x.RecipeId).Distinct().Count(),
                EligibleCount = impacts.Count(x => x.Eligible),
                SharedSubRecipeCount = sharedSubs.Count,
                TotalCostVariance = impacts.Where(x => x.Eligible).Sum(x => x.CostVariance),
                Recipes = impacts.OrderBy(x => x.RecipeCode).ToList()
            };
        }

        public static async Task<SilaBulkSwapApplyResultDto> BulkApplyAsync(
            IRepositoryWrapper repository,
            ILoggerManager logger,
            IMediator mediator,
            Guid organizationId,
            Guid buyerId,
            Guid userId,
            Guid roleId,
            SilaBulkSwapRequestDto request,
            CancellationToken ct)
        {
            if (request.SimulateOnly)
            {
                SilaBulkSwapPreviewDto sim = await BulkPreviewAsync(repository, logger, buyerId, request, ct);
                return new SilaBulkSwapApplyResultDto
                {
                    BulkBatchId = Guid.NewGuid(),
                    Applied = 0,
                    Skipped = sim.AffectedRecipeCount,
                    Messages = { "Simulate only — no recipes changed." },
                    Results = new()
                };
            }

            SilaBulkSwapPreviewDto preview = await BulkPreviewAsync(repository, logger, buyerId, request, ct);
            Guid batchId = Guid.NewGuid();
            SilaBulkSwapApplyResultDto result = new() { BulkBatchId = batchId };
            HashSet<Guid> changedSubs = new();

            foreach (SilaBulkSwapRecipeImpactDto impact in preview.Recipes.Where(x => x.Eligible))
            {
                if (impact.ViaSubRecipe && impact.SharedSubRecipeId != null)
                {
                    if (!changedSubs.Add(impact.SharedSubRecipeId.Value))
                    {
                        result.Skipped++;
                        result.Messages.Add($"Skipped duplicate parent for sub-recipe {impact.SharedSubRecipeCode}.");
                        continue;
                    }
                }

                try
                {
                    SilaSwapApplyResultDto applied = await ApplyAsync(repository, logger, mediator, organizationId, buyerId, userId, roleId,
                        new SilaSwapPreviewRequestDto
                        {
                            RecipeId = impact.ViaSubRecipe && impact.SharedSubRecipeId != null ? impact.SharedSubRecipeId.Value : impact.RecipeId,
                            OriginalMaterialId = request.OriginalMaterialId,
                            ReplacementMaterialId = request.ReplacementMaterialId,
                            ReplacementQuantity = impact.ProposedQuantity,
                            ReplacementUom = impact.ProposedUom,
                            PropertyId = request.PropertyId,
                            LocationId = request.LocationId,
                            Scope = request.Scope,
                            SubmitForApproval = request.SubmitForApproval,
                            Reason = request.Reason
                        }, ct);
                    // Stamp bulk batch on the latest swap record.
                    IngredientSwapRecord? row = await repository.IngredientSwapRecord.FindFirstByConditionAsync(x => x.Id == applied.SwapId);
                    if (row != null)
                    {
                        row.BulkBatchId = batchId;
                        repository.IngredientSwapRecord.Update(row);
                        await repository.SaveAsync();
                    }

                    result.Results.Add(applied);
                    result.Applied++;
                    if (applied.SubmittedForApproval) result.SubmittedForApproval++;
                }
                catch (Exception ex)
                {
                    result.Skipped++;
                    result.Messages.Add($"{impact.RecipeCode}: {ex.Message}");
                }
            }

            return result;
        }

        public static async Task<SilaIngredientIntelligenceDto> IntelligenceAsync(
            IRepositoryWrapper repository, ILoggerManager logger, Guid buyerId, Guid userId, Guid roleId, CancellationToken ct)
        {
            List<Guid>? visible = await SilaSubstitutionRules.GetVisibleLocationIdsAsync(repository, buyerId, userId, roleId, ct);
            IQueryable<RecipeSubstitutionProposal> openQuery = repository.RecipeSubstitutionProposal
                .FindByCondition(x => x.BuyerId == buyerId && x.IsActive && x.Status == Common.SILA_PROPOSAL_PROPOSED);
            if (visible != null)
            {
                openQuery = openQuery.Where(x => x.LocationId != null && visible.Contains(x.LocationId.Value));
            }

            List<RecipeSubstitutionProposal> open = await openQuery.OrderByDescending(x => x.DateCreated).Take(50).ToListAsync(ct);
            List<SilaSubstitutionListItemDto> openItems = await SilaSubstitutionRules.ToListItemsAsync(repository, buyerId, open, ct);

            List<IngredientSwapRecord> recent = await repository.IngredientSwapRecord
                .FindByCondition(x => x.BuyerId == buyerId && x.IsActive)
                .OrderByDescending(x => x.DateCreated)
                .Take(30)
                .ToListAsync(ct);

            int pendingApprovals = await repository.Recipe
                .FindByCondition(x => x.BuyerId == buyerId && x.IsActive && x.Status == Common.SILA_RECIPE_PENDING_APPROVAL)
                .CountAsync(ct);
            int activeTemp = recent.Count(x => x.Scope != SCOPE_PERMANENT && x.Status == STATUS_ACTIVE);
            int restored = recent.Count(x => x.Status == STATUS_RESTORED);
            decimal estimated = recent.Where(x => x.RecipeCostBefore != null && x.RecipeCostAfter != null)
                .Sum(x => (x.RecipeCostBefore!.Value - x.RecipeCostAfter!.Value));

            // Stock breach counts reuse substitution engine short detection on approved recipes (deterministic).
            List<Recipe> approved = await repository.Recipe
                .FindByCondition(x => x.BuyerId == buyerId && x.IsActive && x.Status == Common.SILA_RECIPE_APPROVED && x.ActiveVersion > 0)
                .Take(200)
                .ToListAsync(ct);
            SilaSubstitutionContext? context = approved.Count == 0 ? null : await SilaSubstitutionContext.LoadAsync(repository, buyerId, approved, ct);
            HashSet<Guid> outOfStock = new();
            HashSet<Guid> belowMin = new();
            HashSet<Guid> affected = new();
            int alternatives = 0;
            if (context != null)
            {
                foreach (Recipe recipe in approved)
                {
                    foreach (InventoryLocation outlet in context.FirstOutletPerProperty(recipe.Id))
                    {
                        foreach (RecipeIngredient ingredient in context.IngredientsOf(recipe.Id).Where(x => x.MaterialId != null))
                        {
                            Guid materialId = ingredient.MaterialId!.Value;
                            if (!context.IsShort(outlet.PropertyId, materialId)) continue;
                            affected.Add(recipe.Id);
                            decimal available = context.Available(outlet.PropertyId, materialId);
                            if (available <= 0) outOfStock.Add(materialId);
                            else belowMin.Add(materialId);
                            alternatives += context.Candidates(recipe.Id, ingredient, outlet.PropertyId).Count;
                        }
                    }
                }
            }

            return new SilaIngredientIntelligenceDto
            {
                MaterialsBelowMinimum = belowMin.Count,
                OutOfStockMaterials = outOfStock.Count,
                PredictedShortages = 0, // Predictive engine hooks in when Python forecast is configured; never invent.
                AffectedUniqueRecipes = affected.Count,
                AvailableAlternatives = alternatives,
                PendingUserConfirmations = open.Count,
                PendingRecipeApprovals = pendingApprovals,
                ActiveTemporarySubstitutions = activeTemp,
                OriginalIngredientsRestored = restored,
                EstimatedSavings = Math.Round(Math.Max(0, estimated), 2),
                ValidatedRealizedSavings = 0,
                OpenProposals = openItems,
                RecentSwaps = await ToHistoryItemsAsync(repository, buyerId, recent, ct)
            };
        }

        public static async Task<List<SilaSwapHistoryItemDto>> ToHistoryItemsAsync(
            IRepositoryWrapper repository, Guid buyerId, List<IngredientSwapRecord> rows, CancellationToken ct)
        {
            List<Guid> recipeIds = rows.Select(x => x.RecipeId).Distinct().ToList();
            List<Guid> materialIds = rows.Select(x => x.OriginalMaterialId).Concat(rows.Select(x => x.ReplacementMaterialId)).Distinct().ToList();
            List<Guid> locationIds = rows.Where(x => x.LocationId != null).Select(x => x.LocationId!.Value).Distinct().ToList();
            List<Guid> propertyIds = rows.Where(x => x.PropertyId != null).Select(x => x.PropertyId!.Value).Distinct().ToList();
            Dictionary<Guid, Recipe> recipes = await repository.Recipe.FindByCondition(x => recipeIds.Contains(x.Id)).ToDictionaryAsync(x => x.Id, ct);
            Dictionary<Guid, ItemBuyerMaster> materials = await repository.ItemBuyerMaster.FindByCondition(x => materialIds.Contains(x.Id)).ToDictionaryAsync(x => x.Id, ct);
            Dictionary<Guid, InventoryLocation> locations = locationIds.Count == 0
                ? new()
                : await repository.InventoryLocation.FindByCondition(x => locationIds.Contains(x.Id)).ToDictionaryAsync(x => x.Id, ct);
            Dictionary<Guid, BuyerProperty> properties = propertyIds.Count == 0
                ? new()
                : await repository.BuyerProperty.FindByCondition(x => propertyIds.Contains(x.Id)).ToDictionaryAsync(x => x.Id, ct);

            return rows.Select(row =>
            {
                recipes.TryGetValue(row.RecipeId, out Recipe? recipe);
                materials.TryGetValue(row.OriginalMaterialId, out ItemBuyerMaster? original);
                materials.TryGetValue(row.ReplacementMaterialId, out ItemBuyerMaster? replacement);
                string? locationName = row.LocationId != null && locations.TryGetValue(row.LocationId.Value, out InventoryLocation? loc) ? loc.LocationName : null;
                string? propertyName = row.PropertyId != null && properties.TryGetValue(row.PropertyId.Value, out BuyerProperty? prop) ? prop.PropertyName : null;
                return new SilaSwapHistoryItemDto
                {
                    Id = row.Id,
                    SwapNumber = row.SwapNumber,
                    RecipeId = row.RecipeId,
                    RecipeCode = recipe?.RecipeCode ?? string.Empty,
                    RecipeName = recipe?.Name ?? string.Empty,
                    OriginalRecipeVersion = row.OriginalRecipeVersion,
                    RevisedRecipeVersion = row.RevisedRecipeVersion,
                    OriginalCode = original?.MaterialCode ?? string.Empty,
                    OriginalName = original?.Description ?? string.Empty,
                    ReplacementCode = replacement?.MaterialCode ?? string.Empty,
                    ReplacementName = replacement?.Description ?? string.Empty,
                    OriginalQuantity = row.OriginalQuantity,
                    OriginalUom = row.OriginalUom,
                    ReplacementQuantity = row.ReplacementQuantity,
                    ReplacementUom = row.ReplacementUom,
                    Scope = row.Scope,
                    PropertyName = propertyName,
                    LocationName = locationName,
                    Reason = row.Reason,
                    EstimatedCostImpact = row.RecipeCostAfter != null && row.RecipeCostBefore != null
                        ? row.RecipeCostAfter - row.RecipeCostBefore
                        : null,
                    Status = row.Status,
                    FromAiRecommendation = row.FromAiRecommendation,
                    DateCreated = row.DateCreated,
                    EffectiveFrom = row.EffectiveFrom,
                    EffectiveTo = row.EffectiveTo
                };
            }).ToList();
        }

        private static async Task<List<ApprovedIngredientSubstitution>> LoadApplicableRulesAsync(
            IRepositoryWrapper repository, Guid buyerId, Guid originalMaterialId, Recipe recipe, Guid propertyId, Guid? locationId, CancellationToken ct)
        {
            DateTime now = DateTime.UtcNow;
            List<ApprovedIngredientSubstitution> rules = await repository.ApprovedIngredientSubstitution
                .FindByCondition(x => x.BuyerId == buyerId && x.IsActive && x.ApprovalStatus == "APPROVED"
                    && x.OriginalMaterialId == originalMaterialId
                    && (x.EffectiveFrom == null || x.EffectiveFrom <= now)
                    && (x.EffectiveTo == null || x.EffectiveTo >= now))
                .ToListAsync(ct);
            return rules.Where(x =>
                (x.RecipeId == null || x.RecipeId == recipe.Id)
                && (string.IsNullOrWhiteSpace(x.RecipeCategory) || x.RecipeCategory == recipe.Category)
                && (x.PropertyId == null || x.PropertyId == propertyId)
                && (x.LocationId == null || x.LocationId == locationId))
                .ToList();
        }

        private static async Task<Guid> ResolvePropertyIdAsync(
            IRepositoryWrapper repository, Guid buyerId, Guid? propertyId, Guid? locationId, Guid recipeId, SilaSubstitutionContext context, CancellationToken ct)
        {
            if (propertyId != null) return propertyId.Value;
            if (locationId != null)
            {
                InventoryLocation? location = await repository.InventoryLocation.FindFirstByConditionAsync(
                    x => x.Id == locationId && x.BuyerId == buyerId && x.IsActive);
                if (location != null) return location.PropertyId;
            }

            InventoryLocation? first = context.FirstOutletPerProperty(recipeId).FirstOrDefault();
            if (first != null) return first.PropertyId;

            Guid? any = await repository.BuyerProperty.FindByCondition(x => x.BuyerId == buyerId && x.IsActive)
                .Select(x => (Guid?)x.Id).FirstOrDefaultAsync(ct);
            if (any == null)
            {
                throw new BadRequestCustomException("No property available for stock validation.", "Assign the recipe to an outlet or choose a property.");
            }

            return any.Value;
        }

        private static void EnsureCanSwap(ILoggerManager logger, Recipe recipe, string? scope)
        {
            if (recipe.Status == Common.SILA_RECIPE_INACTIVE)
            {
                throw new BadRequestCustomException("Inactive recipes cannot be swapped.", "Restore or pick an active recipe.");
            }

            if (recipe.Status == Common.SILA_RECIPE_PENDING_APPROVAL && NormalizeScope(scope) == SCOPE_PERMANENT)
            {
                logger.LogError($"Cannot permanently swap while pending approval. RecipeId: {recipe.Id}");
                throw new ConflictCustomException("A version is already waiting for approval.", "Wait for the decision, then swap again.");
            }
        }

        private static SilaSwapRecommendationDto ToRecommendation(
            SilaSubstitutionCandidate candidate, string mode, bool approved, decimal? ratio,
            string allergen, string dietary, string reason, string evidence, List<string> limitations)
        {
            return new SilaSwapRecommendationDto
            {
                MaterialId = candidate.Material.Id,
                MaterialCode = candidate.Material.MaterialCode,
                Description = candidate.Material.Description,
                MaterialGroup = candidate.Material.MaterialGroup,
                    Brand = candidate.Material.ProductType,
                BaseUom = UomConverter.BaseUomOf(candidate.Material),
                UnitCost = candidate.Material.UnitCost,
                AvailableStock = candidate.Available,
                SuggestedQuantity = candidate.Quantity,
                SuggestedUom = candidate.Uom,
                LineCost = candidate.LineCost,
                CostDelta = candidate.CostDelta,
                IsApprovedSubstitute = approved,
                ApprovedRatio = ratio,
                RecommendationReason = reason,
                CulinaryEvidence = evidence,
                AllergenValidation = allergen,
                DietaryValidation = dietary,
                ApprovalRequired = true,
                Mode = mode,
                DataLimitations = limitations
            };
        }

        private static bool BrandsMatch(string? a, string? b)
        {
            if (string.IsNullOrWhiteSpace(a) || string.IsNullOrWhiteSpace(b)) return false;
            return string.Equals(a.Trim(), b.Trim(), StringComparison.OrdinalIgnoreCase);
        }

        private static string NormalizeScope(string? scope)
        {
            string value = (scope ?? SCOPE_PERMANENT).Trim().ToUpperInvariant();
            return value is SCOPE_TEMPORARY or SCOPE_LOCATION or SCOPE_PERMANENT ? value : SCOPE_PERMANENT;
        }

        private static string Truncate(string? value, int max)
        {
            if (string.IsNullOrWhiteSpace(value)) return value ?? string.Empty;
            return value.Length <= max ? value : value[..max];
        }

        private static string currentCode(SilaSwapPreviewDto preview) => preview.Current.ItemCode;
    }
}
