using Buyer.Infrastructure.Contracts.IRepository;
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

        /// <summary>Exact product category, product type and material group code filters.</summary>
        public static IQueryable<MaterialEntity> ByClass(
            IQueryable<MaterialEntity> query, string? productCategory, string? productType, string? materialGroup)
        {
            string? category = Clean(productCategory);
            string? type = Clean(productType);
            string? group = Clean(materialGroup);
            if (category != null)
            {
                query = query.Where(x => x.ProductCategory == category);
            }

            if (type != null)
            {
                query = query.Where(x => x.ProductType == type);
            }

            if (group != null)
            {
                string[] groups = group.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
                query = groups.Length == 1
                    ? query.Where(x => x.MaterialGroup == groups[0])
                    : query.Where(x => groups.Contains(x.MaterialGroup));
            }

            return query;
        }

        private static string? Clean(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
    }
}
