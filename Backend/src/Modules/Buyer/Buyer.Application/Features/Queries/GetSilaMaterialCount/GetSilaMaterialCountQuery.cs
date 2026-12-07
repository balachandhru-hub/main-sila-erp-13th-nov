using Buyer.Domain.Dtos;
using MediatR;

namespace Buyer.Application.Features.Queries.GetSilaMaterialCount
{
    /// <summary>The number of materials matching every filter, without the facet lists (cheap enough for a live preview).</summary>
    public class GetSilaMaterialCountQuery : IRequest<SilaMaterialCountDto>
    {
        public Guid OrganizationId { get; set; }
        public string? Search { get; set; }
        public bool InventoryOnly { get; set; }
        public string? PriceStatus { get; set; }
        public string? ProductCategory { get; set; }
        public string? ProductType { get; set; }
        public string? MaterialGroup { get; set; }
        public SilaMaterialAdvancedFilterDto? Advanced { get; set; }
    }
}
