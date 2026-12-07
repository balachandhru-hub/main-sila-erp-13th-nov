using Buyer.Application.Contracts;
using Buyer.Application.Features.Shared;
using Buyer.Domain.Dto;
using Buyer.Domain.Dtos;
using Buyer.Domain.Entities;
using Buyer.Infrastructure.Contracts.IRepository;
using MediatR;
using SharedKernel.LoggerServices;

namespace Buyer.Application.Features.Queries.GetSilaApprovalApprovers
{
    /// <summary>The approvers a pending level of the document type can be reassigned to.</summary>
    public class GetSilaApprovalApproversQueryHandler : IRequestHandler<GetSilaApprovalApproversQuery, List<SilaApprovalApproverDto>>
    {
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;
        private readonly IIdentityApiClient _identityApiClient;

        public GetSilaApprovalApproversQueryHandler(IRepositoryWrapper repository, ILoggerManager logger, IIdentityApiClient identityApiClient)
        {
            _repository = repository;
            _logger = logger;
            _identityApiClient = identityApiClient;
        }

        public async Task<List<SilaApprovalApproverDto>> Handle(GetSilaApprovalApproversQuery request, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            string approvalType = SilaApprovalDocuments.ApprovalTypeOf(request.ReferenceType);
            List<Guid> ids = await SilaApprovals.CandidateApproverIdsAsync(_repository, buyer.Id, approvalType, cancellationToken);
            if (ids.Count == 0)
            {
                return new List<SilaApprovalApproverDto>();
            }

            List<IdentityUserDto> users = await _identityApiClient.GetUsersByIds(ids, cancellationToken);
            return users
                .GroupBy(x => x.UserId)
                .Select(group => group.First())
                .Select(x => new SilaApprovalApproverDto
                {
                    UserId = x.UserId,
                    Name = string.IsNullOrWhiteSpace(x.Name) ? x.UserName ?? string.Empty : x.Name,
                    Email = x.Email,
                    RoleName = x.RoleName
                })
                .OrderBy(x => x.Name)
                .ToList();
        }
    }
}
