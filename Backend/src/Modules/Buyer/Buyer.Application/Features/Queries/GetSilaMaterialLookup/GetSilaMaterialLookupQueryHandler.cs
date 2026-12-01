using Buyer.Application.Features.Shared;
using Buyer.Domain.Dtos;
using Buyer.Domain.Entities;
using MaterialEntity = Buyer.Domain.Entities.ItemBuyerMaster;
using Buyer.Infrastructure.Contracts.IRepository;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SharedKernel.ExceptionHandler;
using SharedKernel.LoggerServices;

namespace Buyer.Application.Features.Queries.GetSilaMaterialLookup
{
    public class GetSilaMaterialLookupQueryHandler : IRequestHandler<GetSilaMaterialLookupQuery, SilaMaterialLookupDto>
    {
        private const int MAX_LIMIT = 100;
        private const string MANUAL_SOURCE = "MANUAL";

        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;

        public GetSilaMaterialLookupQueryHandler(IRepositoryWrapper repository, ILoggerManager logger)
        {
            _repository = repository;
            _logger = logger;
        }

        public async Task<SilaMaterialLookupDto> Handle(GetSilaMaterialLookupQuery request, CancellationToken cancellationToken)
        {
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            SilaInputRules.MaxLength(_logger, request.Search, SilaInputRules.NAME_LENGTH, "Search");
            int index = Math.Max(0, request.Index);
            int limit = request.Limit <= 0 ? 50 : Math.Min(request.Limit, MAX_LIMIT);
            string term = request.Search?.Trim() ?? string.Empty;
            IQueryable<MaterialEntity> materials = _repository.ItemBuyerMaster.FindByCondition(x => x.BuyerId == buyer.Id && x.IsActive);

            List<SilaMaterialFacetValueDto> values;
            switch (request.Field)
            {
                case "materialGroup":
                    values = (await materials
                            .Where(x => x.MaterialGroup != null && x.MaterialGroup != "")
                            .GroupBy(x => x.MaterialGroup)
                            .Select(g => new { Value = g.Key, Description = g.Max(x => x.MaterialGroupDescription), Sample = g.Max(x => x.Description), Count = g.Count() })
                            .ToListAsync(cancellationToken))
                        .Select(x => new SilaMaterialFacetValueDto { Value = x.Value, Description = x.Description, Sample = x.Sample, Count = x.Count })
                        .ToList();
                    break;
                case "productCategory":
                    values = (await materials
                            .Where(x => x.ProductCategory != null && x.ProductCategory != "")
                            .GroupBy(x => x.ProductCategory!)
                            .Select(g => new { Value = g.Key, Description = g.Max(x => x.ProductCategoryDescription), Count = g.Count() })
                            .ToListAsync(cancellationToken))
                        .Select(x => new SilaMaterialFacetValueDto { Value = x.Value, Description = x.Description, Count = x.Count })
                        .ToList();
                    break;
                case "productType":
                    values = (await materials
                            .Where(x => x.ProductType != null && x.ProductType != "")
                            .GroupBy(x => x.ProductType)
                            .Select(g => new { Value = g.Key, Description = g.Max(x => x.ProductTypeDescription), Count = g.Count() })
                            .ToListAsync(cancellationToken))
                        .Select(x => new SilaMaterialFacetValueDto
                        {
                            Value = x.Value,
                            Description = x.Description ?? SilaProductClassifier.DescribeType(x.Value),
                            Count = x.Count
                        })
                        .ToList();
                    break;
                case "companyCode":
                    values = (await materials
                            .Where(x => x.CompanyCode != null && x.CompanyCode != "")
                            .GroupBy(x => x.CompanyCode!)
                            .Select(g => new { Value = g.Key, Count = g.Count() })
                            .ToListAsync(cancellationToken))
                        .Select(x => new SilaMaterialFacetValueDto { Value = x.Value, Count = x.Count })
                        .ToList();
                    break;
                case "baseUom":
                    values = (await materials
                            .Where(x => x.BaseUnitOfMeasure != null && x.BaseUnitOfMeasure != "")
                            .GroupBy(x => x.BaseUnitOfMeasure)
                            .Select(g => new { Value = g.Key, Count = g.Count() })
                            .ToListAsync(cancellationToken))
                        .Select(x => new SilaMaterialFacetValueDto { Value = x.Value, Count = x.Count })
                        .ToList();
                    break;
                case "source":
                    values = (await materials
                            .GroupBy(x => x.Source ?? string.Empty)
                            .Select(g => new { Value = g.Key, Count = g.Count() })
                            .ToListAsync(cancellationToken))
                        .Select(x => new SilaMaterialFacetValueDto
                        {
                            Value = string.IsNullOrEmpty(x.Value) ? MANUAL_SOURCE : x.Value,
                            Description = string.IsNullOrEmpty(x.Value) ? "Item Master entry" : null,
                            Count = x.Count
                        })
                        .ToList();
                    break;
                case "plant":
                    values = (await _repository.BuyerProperty
                            .FindByCondition(x => x.BuyerId == buyer.Id && x.IsActive && x.PlantCode != null && x.PlantCode != "")
                            .Select(x => new { x.PlantCode, x.PropertyName })
                            .ToListAsync(cancellationToken))
                        .GroupBy(x => x.PlantCode)
                        .Select(g => new SilaMaterialFacetValueDto { Value = g.Key, Description = string.Join(", ", g.Select(x => x.PropertyName).Distinct()) })
                        .ToList();
                    break;
                default:
                    throw new BadRequestCustomException("Unknown filter lookup.", "Use materialGroup, productCategory, productType, companyCode, plant, source or baseUom.");
            }

            if (term.Length > 0)
            {
                values = values
                    .Where(x => x.Value.Contains(term, StringComparison.OrdinalIgnoreCase)
                        || (x.Description?.Contains(term, StringComparison.OrdinalIgnoreCase) ?? false)
                        || (x.Sample?.Contains(term, StringComparison.OrdinalIgnoreCase) ?? false))
                    .ToList();
            }

            List<SilaMaterialFacetValueDto> ordered = values
                .OrderByDescending(x => !string.IsNullOrWhiteSpace(x.Description))
                .ThenByDescending(x => x.Count)
                .ThenBy(x => x.Value, StringComparer.OrdinalIgnoreCase)
                .ToList();
            return new SilaMaterialLookupDto { Total = ordered.Count, Items = ordered.Skip(index).Take(limit).ToList() };
        }
    }
}
