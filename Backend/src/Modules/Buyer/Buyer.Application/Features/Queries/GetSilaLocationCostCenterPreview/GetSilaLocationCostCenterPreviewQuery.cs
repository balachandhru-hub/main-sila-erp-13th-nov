using Buyer.Domain.Dtos;
using MediatR;

namespace Buyer.Application.Features.Queries.GetSilaLocationCostCenterPreview
{
    /// <summary>The cost center Goods Issue would use for a location, and the rule that decided it.</summary>
    public class GetSilaLocationCostCenterPreviewQuery : IRequest<SilaLocationCostCenterPreviewDto>
    {
        public Guid OrganizationId { get; set; }

        public Guid LocationId { get; set; }
    }
}
