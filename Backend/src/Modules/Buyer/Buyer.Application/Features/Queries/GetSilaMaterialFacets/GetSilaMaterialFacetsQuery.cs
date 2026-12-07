using Buyer.Domain.Dtos;
using MediatR;

namespace Buyer.Application.Features.Queries.GetSilaMaterialFacets
{
    public class GetSilaMaterialFacetsQuery : IRequest<SilaMaterialFacetsDto>
    {
        public Guid OrganizationId { get; set; }
        public string? Search { get; set; }
        public bool InventoryOnly { get; set; }
        public string? PriceStatus { get; set; }
        public string? ProductCategory { get; set; }
        public string? ProductType { get; set; }
        public string? MaterialGroup { get; set; }
        /// <summary>Flexi Filter criteria: company code, plant, source, UOM, text, price and date filters.</summary>
        public SilaMaterialAdvancedFilterDto? Advanced { get; set; }
    }
}
