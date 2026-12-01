using Buyer.Domain.Dtos;
using Buyer.Infrastructure.Contracts.IRepository;
using SharedKernel.ExceptionHandler;
using MaterialEntity = Buyer.Domain.Entities.ItemBuyerMaster;

namespace Buyer.Application.Features.Shared
{
    /// <summary>The material master list filters, shared by the page query and the facet counts (large catalogs).</summary>
    public static class SilaMaterialQueryFilters
    {
        /// <summary>Active materials of the buyer narrowed by search, inventory flag and price status.</summary>
        public static IQueryable<MaterialEntity> Base(
            IRepositoryWrapper repository, Guid buyerId, string? search, bool inventoryOnly, string? priceStatus)
        {
            IQueryable<MaterialEntity> query = repository.ItemBuyerMaster.FindByCondition(x => x.BuyerId == buyerId && x.IsActive);
            if (inventoryOnly)
            {
                query = query.Where(x => x.IsInventoryItem);
            }

            if (!string.IsNullOrWhiteSpace(search))
            {
                string term = search.Trim();
                query = query.Where(x =>
                    (x.MaterialCode != null && x.MaterialCode.Contains(term)) ||
                    (x.Description != null && x.Description.Contains(term)) ||
                    (x.ProductCategory != null && x.ProductCategory.Contains(term)) ||
                    (x.ProductType != null && x.ProductType.Contains(term)) ||
                    (x.ProductTypeDescription != null && x.ProductTypeDescription.Contains(term)) ||
                    (x.ProductCategoryDescription != null && x.ProductCategoryDescription.Contains(term)) ||
                    (x.MaterialGroup != null && x.MaterialGroup.Contains(term)) ||
                    (x.MaterialGroupDescription != null && x.MaterialGroupDescription.Contains(term)) ||
                    (x.Barcode != null && x.Barcode == term));
            }

            return SilaMaterialRules.FilterByPriceStatus(query, repository, buyerId, priceStatus);
        }

        public static readonly string[] ExcludableFields =
            { "materialGroup", "productCategory", "productType", "companyCode", "plant", "source", "baseUom" };

        private static readonly string[] TextOperators = { "contains", "equals", "startswith", "endswith", "isempty", "isnotempty" };
        private const int MAX_LIST_VALUES = 500;

        /// <summary>Product category, product type and material group code filters; a comma list matches any of its values.</summary>
        public static IQueryable<MaterialEntity> ByClass(
            IQueryable<MaterialEntity> query, string? productCategory, string? productType, string? materialGroup,
            SilaMaterialAdvancedFilterDto? advanced = null)
        {
            HashSet<string> excluded = ExcludedFields(advanced);
            string[] categories = Split(productCategory);
            string[] types = Split(productType);
            string[] groups = Split(materialGroup);
            if (categories.Length > 0)
            {
                query = excluded.Contains("productcategory")
                    ? query.Where(x => x.ProductCategory == null || !categories.Contains(x.ProductCategory))
                    : query.Where(x => x.ProductCategory != null && categories.Contains(x.ProductCategory));
            }

            if (types.Length > 0)
            {
                query = excluded.Contains("producttype")
                    ? query.Where(x => x.ProductType == null || !types.Contains(x.ProductType))
                    : query.Where(x => types.Contains(x.ProductType));
            }

            if (groups.Length > 0)
            {
                query = excluded.Contains("materialgroup")
                    ? query.Where(x => x.MaterialGroup == null || !groups.Contains(x.MaterialGroup))
                    : query.Where(x => groups.Contains(x.MaterialGroup));
            }

            return query;
        }

        /// <summary>Throws a bad request for an operator, date range, price range or excluded field the filter does not support.</summary>
        public static void Validate(SilaMaterialAdvancedFilterDto? advanced)
        {
            if (advanced == null)
            {
                return;
            }

            foreach (string field in Split(advanced.Exclude))
            {
                if (!ExcludableFields.Contains(field, StringComparer.OrdinalIgnoreCase))
                {
                    throw new BadRequestCustomException($"Unknown exclude field '{field}'.", $"Exclude supports: {string.Join(", ", ExcludableFields)}.");
                }
            }

            ValidateOperator(advanced.MaterialCodeOp, "Material code");
            ValidateOperator(advanced.DescriptionOp, "Description");
            foreach ((string name, string? value) in new[]
            {
                ("Company code", advanced.CompanyCode), ("Plant", advanced.Plant), ("Source", advanced.Source), ("Base UOM", advanced.BaseUom),
            })
            {
                if (Split(value).Length > MAX_LIST_VALUES)
                {
                    throw new BadRequestCustomException($"Too many {name} values.", $"Select at most {MAX_LIST_VALUES} values.");
                }
            }

            if ((advanced.MaterialCode?.Trim().Length ?? 0) > 200 || (advanced.Description?.Trim().Length ?? 0) > 200)
            {
                throw new BadRequestCustomException("Filter text is too long.", "Enter at most 200 characters.");
            }

            if (advanced.MinPrice.HasValue && advanced.MaxPrice.HasValue && advanced.MinPrice > advanced.MaxPrice)
            {
                throw new BadRequestCustomException("Price range is invalid.", "The minimum price is above the maximum price.");
            }

            if (advanced.CreatedFrom.HasValue && advanced.CreatedTo.HasValue && advanced.CreatedFrom > advanced.CreatedTo)
            {
                throw new BadRequestCustomException("Created date range is invalid.", "The start date is after the end date.");
            }

            if (advanced.ModifiedFrom.HasValue && advanced.ModifiedTo.HasValue && advanced.ModifiedFrom > advanced.ModifiedTo)
            {
                throw new BadRequestCustomException("Modified date range is invalid.", "The start date is after the end date.");
            }
        }

        /// <summary>The Flexi Filter fields: company code, plant, source, base UOM, text, price and date criteria.</summary>
        public static IQueryable<MaterialEntity> Advanced(
            IQueryable<MaterialEntity> query, IRepositoryWrapper repository, Guid buyerId, SilaMaterialAdvancedFilterDto? advanced)
        {
            if (advanced == null)
            {
                return query;
            }

            Validate(advanced);
            HashSet<string> excluded = ExcludedFields(advanced);

            string[] companies = Split(advanced.CompanyCode);
            if (companies.Length > 0)
            {
                query = excluded.Contains("companycode")
                    ? query.Where(x => x.CompanyCode == null || !companies.Contains(x.CompanyCode))
                    : query.Where(x => x.CompanyCode != null && companies.Contains(x.CompanyCode));
            }

            string[] sources = Split(advanced.Source);
            if (sources.Length > 0)
            {
                bool includesManual = sources.Contains("MANUAL", StringComparer.OrdinalIgnoreCase);
                string[] named = sources.Where(x => !x.Equals("MANUAL", StringComparison.OrdinalIgnoreCase)).ToArray();
                query = excluded.Contains("source")
                    ? query.Where(x => !(x.Source != null && x.Source != "" && named.Contains(x.Source)) && !(includesManual && (x.Source == null || x.Source == "")))
                    : query.Where(x => (x.Source != null && named.Contains(x.Source)) || (includesManual && (x.Source == null || x.Source == "")));
            }

            string[] uoms = Split(advanced.BaseUom);
            if (uoms.Length > 0)
            {
                query = excluded.Contains("baseuom")
                    ? query.Where(x => x.BaseUnitOfMeasure == null || !uoms.Contains(x.BaseUnitOfMeasure))
                    : query.Where(x => x.BaseUnitOfMeasure != null && uoms.Contains(x.BaseUnitOfMeasure));
            }

            string[] plants = Split(advanced.Plant);
            if (plants.Length > 0)
            {
                IQueryable<Guid> stocked = StockedMaterialIds(repository, buyerId, plants);
                query = excluded.Contains("plant")
                    ? query.Where(x => !stocked.Contains(x.Id))
                    : query.Where(x => stocked.Contains(x.Id));
            }

            if (advanced.NoPlant)
            {
                IQueryable<Guid> assigned = repository.InventoryLocationMaterial.FindByCondition(x => x.IsActive).Select(x => x.MaterialId);
                query = query.Where(x => !assigned.Contains(x.Id));
            }

            query = ByText(query, advanced.MaterialCode, advanced.MaterialCodeOp, code: true);
            query = ByText(query, advanced.Description, advanced.DescriptionOp, code: false);

            if (advanced.MinPrice.HasValue)
            {
                decimal min = advanced.MinPrice.Value;
                query = query.Where(x => x.UnitCost >= min);
            }

            if (advanced.MaxPrice.HasValue)
            {
                decimal max = advanced.MaxPrice.Value;
                query = query.Where(x => x.UnitCost <= max);
            }

            if (advanced.CreatedFrom.HasValue)
            {
                DateTime from = advanced.CreatedFrom.Value.Date;
                query = query.Where(x => x.DateCreated >= from);
            }

            if (advanced.CreatedTo.HasValue)
            {
                DateTime to = advanced.CreatedTo.Value.Date.AddDays(1);
                query = query.Where(x => x.DateCreated < to);
            }

            if (advanced.ModifiedFrom.HasValue)
            {
                DateTime from = advanced.ModifiedFrom.Value.Date;
                query = query.Where(x => x.DateUpdated >= from);
            }

            if (advanced.ModifiedTo.HasValue)
            {
                DateTime to = advanced.ModifiedTo.Value.Date.AddDays(1);
                query = query.Where(x => x.DateUpdated < to);
            }

            return query;
        }

        /// <summary>Materials stocked by a location of a property with one of the plant codes.</summary>
        public static IQueryable<Guid> StockedMaterialIds(IRepositoryWrapper repository, Guid buyerId, string[] plants)
        {
            IQueryable<Guid> locationIds =
                from location in repository.InventoryLocation.FindByCondition(x => x.BuyerId == buyerId && x.IsActive)
                join property in repository.BuyerProperty.FindByCondition(x => x.BuyerId == buyerId)
                    on location.PropertyId equals property.Id
                where plants.Contains(property.PlantCode)
                select location.Id;
            return repository.InventoryLocationMaterial
                .FindByCondition(x => x.IsActive && locationIds.Contains(x.LocationId))
                .Select(x => x.MaterialId);
        }

        private static IQueryable<MaterialEntity> ByText(IQueryable<MaterialEntity> query, string? text, string? op, bool code)
        {
            string operation = string.IsNullOrWhiteSpace(op) ? "contains" : op.Trim().ToLowerInvariant();
            string? term = Clean(text);
            if (operation == "isempty")
            {
                return code ? query.Where(x => x.MaterialCode == null || x.MaterialCode == "") : query.Where(x => x.Description == null || x.Description == "");
            }

            if (operation == "isnotempty")
            {
                return code ? query.Where(x => x.MaterialCode != null && x.MaterialCode != "") : query.Where(x => x.Description != null && x.Description != "");
            }

            if (term == null)
            {
                return query;
            }

            return (operation, code) switch
            {
                ("equals", true) => query.Where(x => x.MaterialCode == term),
                ("startswith", true) => query.Where(x => x.MaterialCode != null && x.MaterialCode.StartsWith(term)),
                ("endswith", true) => query.Where(x => x.MaterialCode != null && x.MaterialCode.EndsWith(term)),
                (_, true) => query.Where(x => x.MaterialCode != null && x.MaterialCode.Contains(term)),
                ("equals", false) => query.Where(x => x.Description == term),
                ("startswith", false) => query.Where(x => x.Description != null && x.Description.StartsWith(term)),
                ("endswith", false) => query.Where(x => x.Description != null && x.Description.EndsWith(term)),
                _ => query.Where(x => x.Description != null && x.Description.Contains(term)),
            };
        }

        private static void ValidateOperator(string? op, string field)
        {
            if (!string.IsNullOrWhiteSpace(op) && !TextOperators.Contains(op.Trim().ToLowerInvariant()))
            {
                throw new BadRequestCustomException($"Unknown {field} operator.", "Use contains, equals, startsWith, endsWith, isEmpty or isNotEmpty.");
            }
        }

        private static HashSet<string> ExcludedFields(SilaMaterialAdvancedFilterDto? advanced) =>
            Split(advanced?.Exclude).Select(x => x.ToLowerInvariant()).ToHashSet();

        private static string[] Split(string? value) =>
            string.IsNullOrWhiteSpace(value)
                ? Array.Empty<string>()
                : value.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).Distinct().ToArray();

        private static string? Clean(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
    }
}
