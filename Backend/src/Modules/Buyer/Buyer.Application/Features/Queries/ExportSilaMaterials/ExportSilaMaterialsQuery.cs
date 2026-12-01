using Buyer.Domain.Dtos;
using MediatR;

namespace Buyer.Application.Features.Queries.ExportSilaMaterials
{
    /// <summary>The material Excel file: the empty template, or the buyer's materials (filtered) with their conversions.</summary>
    public class ExportSilaMaterialsQuery : IRequest<byte[]>
    {
        public Guid OrganizationId { get; set; }
        public bool TemplateOnly { get; set; }
        public string? Search { get; set; }
        public string? PriceStatus { get; set; }
        public bool InventoryOnly { get; set; }
        public string? ProductCategory { get; set; }
        public string? ProductType { get; set; }
        public string? MaterialGroup { get; set; }
        public SilaMaterialAdvancedFilterDto? Advanced { get; set; }
    }
}
