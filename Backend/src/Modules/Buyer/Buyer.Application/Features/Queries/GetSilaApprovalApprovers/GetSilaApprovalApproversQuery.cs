using Buyer.Domain.Dtos;
using MediatR;

namespace Buyer.Application.Features.Queries.GetSilaApprovalApprovers
{
    public class GetSilaApprovalApproversQuery : IRequest<List<SilaApprovalApproverDto>>
    {
        public Guid OrganizationId { get; set; }
        public string ReferenceType { get; set; } = string.Empty;
    }
}
