using Buyer.Domain.Dtos;
using MediatR;

namespace Buyer.Application.Features.Queries.GetSilaMaterialLookup
{
    /// <summary>One page of the values of a Flexi Filter field, searched by code or description.</summary>
    public class GetSilaMaterialLookupQuery : IRequest<SilaMaterialLookupDto>
    {
        public Guid OrganizationId { get; set; }

        /// <summary>materialGroup | productCategory | productType | companyCode | plant | source | baseUom.</summary>
        public string Field { get; set; } = string.Empty;

        public string? Search { get; set; }
        public int Index { get; set; }
        public int Limit { get; set; }
    }
}
