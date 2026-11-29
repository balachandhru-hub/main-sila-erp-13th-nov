using Buyer.Application.Features.Shared;
using Buyer.Domain.Common;
using Buyer.Domain.Entities;
using Buyer.Infrastructure.Contracts.IRepository;
using MediatR;
using SharedKernel.ExceptionHandler;
using SharedKernel.LoggerServices;

namespace Buyer.Application.Features.Commands.ReassignSilaApproval
{
    public class ReassignSilaApprovalCommandHandler : IRequestHandler<ReassignSilaApprovalCommand, Guid>
    {
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;

        public ReassignSilaApprovalCommandHandler(IRepositoryWrapper repository, ILoggerManager logger)
        {
            _repository = repository;
            _logger = logger;
        }

        public async Task<Guid> Handle(ReassignSilaApprovalCommand request, CancellationToken cancellationToken)
        {
            _logger.LogInfo($"Reassigning approval. ReferenceType: {request.ReferenceType}, ReferenceId: {request.ReferenceId}, NewApproverId: {request.NewApproverId}");

            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            string documentNumber = await SilaApprovalDocuments.NumberOfAsync(
                _repository, _logger, buyer.Id, request.ReferenceType, request.ReferenceId);

            SilaApprovalStep step = await SilaApprovals.ReassignAsync(
                _repository, _logger, buyer.Id, request.ReferenceType, request.ReferenceId, request.UserId,
                SilaAccess.IsAdministrator(request.RoleId), request.NewApproverId, documentNumber, cancellationToken);
            await _repository.SaveAsync();

            _logger.LogInfo($"Approval reassigned. ReferenceId: {request.ReferenceId}, Level: {step.Order}, UserId: {step.UserId}");
            return step.Id;
        }
    }
}
