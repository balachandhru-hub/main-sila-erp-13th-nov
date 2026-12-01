using Buyer.Application.Features.Shared;
using Buyer.Domain.Common;
using Buyer.Domain.Dtos;
using Buyer.Domain.Entities;
using Buyer.Infrastructure.Contracts.IRepository;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SharedKernel.ExceptionHandler;
using SharedKernel.LoggerServices;

namespace Buyer.Application.Features.Commands.CloneSilaRecipe
{
    /// <summary>
    /// Creates a new DRAFT recipe (version 1, next RI code) from an existing recipe's chosen version.
    /// CLONE keeps outlet prices; COPY clears them. POS code is always cleared on the new recipe.
    /// </summary>
    public class CloneSilaRecipeCommandHandler : IRequestHandler<CloneSilaRecipeCommand, Guid>
    {
        public const string MODE_CLONE = "CLONE";
        public const string MODE_COPY = "COPY";
        public const string EVENT_CLONED = "CLONED";
        public const string EVENT_COPIED = "COPIED";

        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;

        public CloneSilaRecipeCommandHandler(IRepositoryWrapper repository, ILoggerManager logger)
        {
            _repository = repository;
            _logger = logger;
        }

        public Task<Guid> Handle(CloneSilaRecipeCommand request, CancellationToken cancellationToken)
        {
            return SilaRetry.RunAsync(_repository, _logger, nameof(CloneSilaRecipeCommand), () => HandleOnceAsync(request, cancellationToken));
        }

        private async Task<Guid> HandleOnceAsync(CloneSilaRecipeCommand request, CancellationToken cancellationToken)
        {
            string mode = NormalizeMode(request.Mode, request.Request?.Mode);
            _logger.LogInfo($"Cloning recipe. RecipeId: {request.RecipeId}, Mode: {mode}, OrganizationId: {request.OrganizationId}");

            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            Recipe? source = await _repository.Recipe
                .FindByCondition(x => x.Id == request.RecipeId && x.BuyerId == buyer.Id && x.IsActive)
                .FirstOrDefaultAsync(cancellationToken);
            if (source == null)
            {
                throw new NotFoundCustomException("Recipe not found.", "Select a recipe of this organization.");
            }

            int version = request.Request?.Version ?? source.Version;
            if (version < 1 || version > source.Version)
            {
                throw new NotFoundCustomException("Version not found.", $"Choose a version between 1 and {source.Version}.");
            }

            SilaRecipeReadiness readiness = await SilaRecipeReadiness.LoadAsync(_repository, buyer.Id, new List<Guid> { source.Id }, cancellationToken);
            List<RecipeIngredient> ingredients = readiness.IngredientsOf(source.Id, version);
            List<RecipeOutletPrice> prices = readiness.PricesOf(source.Id, version);

            bool showDraft = SilaRecipeRules.ShowsDraftHeader(source, version);
            string sourceName = showDraft ? SilaRecipeRules.LatestName(source) : source.Name;
            string? overrideName = string.IsNullOrWhiteSpace(request.Request?.Name) ? null : request.Request!.Name.Trim();
            string newName = overrideName ?? AppendSuffix(sourceName, mode == MODE_COPY ? "Copy" : "Clone");

            SilaRecipeWriteDto write = new()
            {
                Name = Truncate(newName, 200),
                Description = source.Description,
                FamilyId = source.FamilyId,
                CategoryId = source.CategoryId,
                Category = source.Category,
                ItemMode = source.ItemMode,
                ProductClass = source.ProductClass,
                RecipeFormat = source.RecipeFormat,
                Subcategory = source.Subcategory,
                ServingQty = showDraft ? SilaRecipeRules.LatestServingQty(source) : source.ServingQty,
                ServingUom = showDraft ? SilaRecipeRules.LatestServingUom(source) : source.ServingUom,
                SellingUom = showDraft ? SilaRecipeRules.LatestSellingUom(source) : source.SellingUom,
                // New recipe must not inherit the selling POS binding.
                PosCode = null,
                PosItem = source.PosItem,
                Currency = source.Currency,
                TrimLossPercent = source.TrimLossPercent,
                CookingLossPercent = source.CookingLossPercent,
                WasteFactorPercent = source.WasteFactorPercent,
                PrepTimeMinutes = source.PrepTimeMinutes,
                CookTimeMinutes = source.CookTimeMinutes,
                PreparationSteps = source.PreparationSteps,
                Ingredients = ingredients.Select(x => new SilaRecipeIngredientWriteDto
                {
                    MaterialId = x.MaterialId,
                    SubRecipeId = x.SubRecipeId,
                    Quantity = x.Quantity,
                    Uom = x.Uom
                }).ToList(),
                OutletPrices = mode == MODE_CLONE
                    ? prices.Select(x => new SilaRecipeOutletPriceWriteDto
                    {
                        OutletLocationId = x.OutletLocationId,
                        MenuPrice = x.MenuPrice,
                        Currency = x.Currency,
                        // Keep outlet menu prices; drop outlet POS bindings with the header POS clear.
                        PosCode = null,
                        PosItem = x.PosItem
                    }).ToList()
                    : new List<SilaRecipeOutletPriceWriteDto>()
            };

            if (write.Ingredients.Count == 0)
            {
                throw new BadRequestCustomException(
                    "Recipe has no ingredients to duplicate.",
                    "Add at least one ingredient on the source recipe before cloning or copying.");
            }

            string recipeCode = await DocumentNumber.NextAsync(_repository, buyer.Id, DocumentNumber.RECIPE, 8, cancellationToken);
            Recipe recipe = new Recipe
            {
                Id = Guid.NewGuid(),
                BuyerId = buyer.Id,
                RecipeCode = recipeCode,
                Status = Common.SILA_RECIPE_DRAFT,
                Version = 1,
                ActiveVersion = 0,
                IsActive = true
            };

            await SilaRecipeRules.ApplyAsync(_repository, _logger, buyer.Id, request.UserId, request.RoleId, recipe, write, cancellationToken);
            _repository.Recipe.Create(recipe);

            string eventName = mode == MODE_COPY ? EVENT_COPIED : EVENT_CLONED;
            string note = $"{eventName} from {source.RecipeCode} v{version} ({source.Id}).";
            new InventoryLedger(_repository, buyer.Id, request.UserId)
                .AddEvent(Common.SILA_REF_RECIPE, recipe.Id, SilaRecipeRules.EVENT_CREATED, note);
            new InventoryLedger(_repository, buyer.Id, request.UserId)
                .AddEvent(Common.SILA_REF_RECIPE, source.Id, eventName, $"Created {recipe.RecipeCode} ({recipe.Id}).");

            await _repository.SaveAsync();

            _logger.LogInfo($"Recipe {mode.ToLowerInvariant()}d. SourceId: {source.Id}, NewId: {recipe.Id}, RecipeCode: {recipe.RecipeCode}");
            return recipe.Id;
        }

        private static string NormalizeMode(string? commandMode, string? requestMode)
        {
            string raw = (requestMode ?? commandMode ?? MODE_CLONE).Trim().ToUpperInvariant();
            if (raw == MODE_COPY) return MODE_COPY;
            if (raw == MODE_CLONE || raw == "DUPLICATE") return MODE_CLONE;
            throw new BadRequestCustomException("Invalid clone mode.", "Use CLONE or COPY.");
        }

        private static string AppendSuffix(string name, string suffix)
        {
            string trimmed = (name ?? string.Empty).Trim();
            if (string.IsNullOrEmpty(trimmed)) trimmed = "Recipe";
            string marker = $" ({suffix})";
            if (trimmed.EndsWith(marker, StringComparison.OrdinalIgnoreCase)) return trimmed;
            return Truncate(trimmed + marker, 200);
        }

        private static string Truncate(string value, int max)
        {
            if (string.IsNullOrEmpty(value) || value.Length <= max) return value;
            return value.Substring(0, max).TrimEnd();
        }
    }
}
