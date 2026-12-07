using MediatR;

namespace Buyer.Application.Features.Commands.ReassignSilaApproval
{
    /// <summary>The current approver (or the administrator) hands the pending level of a document to another approver.</summary>
    public class ReassignSilaApprovalCommand : IRequest<Guid>
    {
        public Guid OrganizationId { get; set; }
        public Guid UserId { get; set; }
        public Guid RoleId { get; set; }
        public string ReferenceType { get; set; } = string.Empty;
        public Guid ReferenceId { get; set; }
        public Guid NewApproverId { get; set; }
    }
}
