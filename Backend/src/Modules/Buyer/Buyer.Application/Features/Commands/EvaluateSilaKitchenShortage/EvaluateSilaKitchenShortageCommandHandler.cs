using Buyer.Application.Features.Shared;
using Buyer.Domain.Dtos;
using Buyer.Domain.Entities;
using Buyer.Infrastructure.Contracts.IRepository;
using MediatR;
using SharedKernel.LoggerServices;

namespace Buyer.Application.Features.Commands.EvaluateSilaKitchenShortage
{
    public class EvaluateSilaKitchenShortageCommandHandler
        : IRequestHandler<EvaluateSilaKitchenShortageCommand, SilaKitchenShortageEvaluateResultDto>
    {
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;

        public EvaluateSilaKitchenShortageCommandHandler(IRepositoryWrapper repository, ILoggerManager logger)
        {
            _repository = repository;
            _logger = logger;
        }

        public async Task<SilaKitchenShortageEvaluateResultDto> Handle(
            EvaluateSilaKitchenShortageCommand command,
            CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, command.OrganizationId);
            await SilaAccess.EnsureLocationAccessAsync(
                _repository, _logger, buyer.Id, command.UserId, command.RoleId, command.Request.LocationId, cancellationToken);

            return await SilaKitchenShortageMonitor.EvaluateAsync(
                _repository,
                _logger,
                buyer.Id,
                command.UserId,
                command.Request,
                cancellationToken);
        }
    }
}
