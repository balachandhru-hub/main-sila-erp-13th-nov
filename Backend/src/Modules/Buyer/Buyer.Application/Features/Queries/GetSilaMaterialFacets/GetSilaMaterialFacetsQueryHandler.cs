using Buyer.Application.Features.Shared;
using Buyer.Domain.Dtos;
using Buyer.Domain.Entities;
using MaterialEntity = Buyer.Domain.Entities.ItemBuyerMaster;
using Buyer.Infrastructure.Contracts.IRepository;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SharedKernel.ExceptionHandler;
using SharedKernel.LoggerServices;

namespace Buyer.Application.Features.Queries.GetSilaMaterialFacets
{
    /// <summary>The matching total and the category / type / group counts that drive the material master filters.</summary>
    public class GetSilaMaterialFacetsQueryHandler : IRequestHandler<GetSilaMaterialFacetsQuery, SilaMaterialFacetsDto>
    {
        private const int MAX_GROUPS = 200;

        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;

        public GetSilaMaterialFacetsQueryHandler(IRepositoryWrapper repository, ILoggerManager logger)
        {
            _repository = repository;
            _logger = logger;
        }

        public async Task<SilaMaterialFacetsDto> Handle(GetSilaMaterialFacetsQuery request, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            string? priceStatus = string.IsNullOrWhiteSpace(request.PriceStatus) ? null : request.PriceStatus.Trim().ToUpperInvariant();
            if (priceStatus != null && !SilaMaterialRules.PriceStatuses.Contains(priceStatus))
            {
                throw new BadRequestCustomException("Unknown price status.", "Filter by APPROVED, MISSING or PENDING_APPROVAL.");
            }

            SilaInputRules.MaxLength(_logger, request.Search, SilaInputRules.NAME_LENGTH, "Search");
            IQueryable<MaterialEntity> baseQuery = SilaMaterialQueryFilters.Base(
                _repository, buyer.Id, request.Search, request.InventoryOnly, priceStatus);

            IQueryable<MaterialEntity> filtered = SilaMaterialQueryFilters.ByClass(baseQuery, request.ProductCategory, request.ProductType, request.MaterialGroup, request.Advanced);
            int total = await SilaMaterialQueryFilters.Advanced(filtered, _repository, buyer.Id, request.Advanced)
                .CountAsync(cancellationToken);

            List<SilaMaterialFacetValueDto> categories = (await baseQuery
                .Where(x => x.ProductCategory != null && x.ProductCategory != "")
                .GroupBy(x => x.ProductCategory!)
                .Select(g => new { Value = g.Key, Description = g.Max(x => x.ProductCategoryDescription), Count = g.Count() })
                .OrderByDescending(x => x.Count)
                .ToListAsync(cancellationToken))
                .Select(x => new SilaMaterialFacetValueDto { Value = x.Value, Description = x.Description, Count = x.Count })
                .ToList();

            List<SilaMaterialFacetValueDto> types = (await baseQuery
                .Where(x => x.ProductType != null && x.ProductType != "")
                .GroupBy(x => x.ProductType)
                .Select(g => new { Value = g.Key, Description = g.Max(x => x.ProductTypeDescription), Count = g.Count() })
                .OrderByDescending(x => x.Count)
                .ToListAsync(cancellationToken))
                .Select(x => new SilaMaterialFacetValueDto
                {
                    Value = x.Value,
                    Description = x.Description ?? SilaProductClassifier.DescribeType(x.Value),
                    Count = x.Count
                })
                .ToList();

            List<SilaMaterialFacetValueDto> groups = (await baseQuery
                .Where(x => x.MaterialGroup != null && x.MaterialGroup != "")
                .GroupBy(x => x.MaterialGroup)
                .Select(g => new { Value = g.Key, Description = g.Max(x => x.MaterialGroupDescription), Sample = g.Max(x => x.Description), Count = g.Count() })
                .OrderByDescending(x => x.Count)
                .Take(MAX_GROUPS)
                .ToListAsync(cancellationToken))
                .Select(x => new SilaMaterialFacetValueDto { Value = x.Value, Description = x.Description, Count = x.Count, Sample = x.Sample })
                .ToList();

            return new SilaMaterialFacetsDto { Total = total, Categories = categories, Types = types, Groups = groups };
        }
    }
}
