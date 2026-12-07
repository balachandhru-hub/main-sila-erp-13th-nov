using Buyer.Application.Features.Shared;
using Buyer.Domain.Dtos;
using Buyer.Domain.Entities;
using MaterialEntity = Buyer.Domain.Entities.ItemBuyerMaster;
using Buyer.Infrastructure.Contracts.IRepository;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SharedKernel.ExceptionHandler;
using SharedKernel.LoggerServices;

namespace Buyer.Application.Features.Queries.GetSilaMaterialCount
{
    public class GetSilaMaterialCountQueryHandler : IRequestHandler<GetSilaMaterialCountQuery, SilaMaterialCountDto>
    {
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;

        public GetSilaMaterialCountQueryHandler(IRepositoryWrapper repository, ILoggerManager logger)
        {
            _repository = repository;
            _logger = logger;
        }

        public async Task<SilaMaterialCountDto> Handle(GetSilaMaterialCountQuery request, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            string? priceStatus = string.IsNullOrWhiteSpace(request.PriceStatus) ? null : request.PriceStatus.Trim().ToUpperInvariant();
            if (priceStatus != null && !SilaMaterialRules.PriceStatuses.Contains(priceStatus))
            {
                throw new BadRequestCustomException("Unknown price status.", "Filter by APPROVED, MISSING or PENDING_APPROVAL.");
            }

            SilaInputRules.MaxLength(_logger, request.Search, SilaInputRules.NAME_LENGTH, "Search");
            IQueryable<MaterialEntity> query = SilaMaterialQueryFilters.Base(_repository, buyer.Id, request.Search, request.InventoryOnly, priceStatus);
            query = SilaMaterialQueryFilters.ByClass(query, request.ProductCategory, request.ProductType, request.MaterialGroup, request.Advanced);
            query = SilaMaterialQueryFilters.Advanced(query, _repository, buyer.Id, request.Advanced);
            return new SilaMaterialCountDto { Total = await query.CountAsync(cancellationToken) };
        }
    }
}
