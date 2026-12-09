using Buyer.Application.Features.Shared;
using Buyer.Domain.Dtos;
using Buyer.Domain.Entities;
using MaterialEntity = Buyer.Domain.Entities.ItemBuyerMaster;
using Buyer.Infrastructure.Contracts.IRepository;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SharedKernel.ExceptionHandler;
using SharedKernel.LoggerServices;

namespace Buyer.Application.Features.Queries.ExportSilaMaterials
{
    public class ExportSilaMaterialsQueryHandler : IRequestHandler<ExportSilaMaterialsQuery, byte[]>
    {
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;

        public ExportSilaMaterialsQueryHandler(IRepositoryWrapper repository, ILoggerManager logger)
        {
            _repository = repository;
            _logger = logger;
        }

        public async Task<byte[]> Handle(ExportSilaMaterialsQuery request, CancellationToken cancellationToken)
        {
            _logger.LogInfo($"Exporting materials. OrganizationId: {request.OrganizationId}, TemplateOnly: {request.TemplateOnly}, Search: {request.Search}, PriceStatus: {request.PriceStatus}");

            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            if (request.TemplateOnly)
            {
                byte[] template = SilaMaterialExcel.Build(new List<MaterialEntity>(), new Dictionary<Guid, List<MaterialUomConversion>>());
                _logger.LogInfo($"Material template built. BuyerId: {buyer.Id}");
                return template;
            }

            string? priceStatus = string.IsNullOrWhiteSpace(request.PriceStatus) ? null : request.PriceStatus.Trim().ToUpperInvariant();
            if (priceStatus != null && !SilaMaterialRules.PriceStatuses.Contains(priceStatus))
            {
                _logger.LogError($"Unknown price status filter. PriceStatus: {request.PriceStatus}");
                throw new BadRequestCustomException("Unknown price status.", "Filter by APPROVED, MISSING or PENDING_APPROVAL.");
            }

            IQueryable<MaterialEntity> query = SilaMaterialQueryFilters.Base(
                _repository, buyer.Id, request.Search, request.InventoryOnly, priceStatus);
            query = SilaMaterialQueryFilters.ByClass(query, request.ProductCategory, request.ProductType, request.MaterialGroup, request.Advanced);
            query = SilaMaterialQueryFilters.Advanced(query, _repository, buyer.Id, request.Advanced);
            int total = await query.CountAsync(cancellationToken);
            if (total > SilaMaterialExcel.MAX_ROWS)
            {
                _logger.LogError($"Material export too large. Rows: {total}, BuyerId: {buyer.Id}");
                throw new BadRequestCustomException(
                    "Too many materials to export.",
                    $"Narrow the search or the price status filter to at most {SilaMaterialExcel.MAX_ROWS} materials.");
            }

            List<MaterialEntity> materials = await query.OrderBy(x => x.MaterialCode).ToListAsync(cancellationToken);
            Dictionary<Guid, List<MaterialUomConversion>> conversions = await UomConverter.GetConversionsAsync(
                _repository, materials.Select(x => x.Id), cancellationToken);
            Dictionary<Guid, List<SilaMaterialLocationDto>> stocking = await SilaMaterialStocking.GetStockingAsync(
                _repository, buyer.Id, materials.Select(x => x.Id), cancellationToken);
            List<SilaInventoryExcelRow> inventoryRows = await BuildInventoryRowsAsync(materials, stocking, cancellationToken);
            byte[] file = SilaMaterialExcel.Build(materials, conversions, stocking, inventoryRows);

            _logger.LogInfo($"Materials exported. Rows: {materials.Count}, InventoryRows: {inventoryRows.Count}, BuyerId: {buyer.Id}");
            return file;
        }

        /// <summary>Optional Inventory sheet rows: assigned locations with current ledger on-hand (base UOM).</summary>
        private async Task<List<SilaInventoryExcelRow>> BuildInventoryRowsAsync(
            List<MaterialEntity> materials,
            Dictionary<Guid, List<SilaMaterialLocationDto>> stocking,
            CancellationToken cancellationToken)
        {
            List<SilaInventoryExcelRow> rows = new List<SilaInventoryExcelRow>();
            List<Guid> materialIds = materials.Select(x => x.Id).ToList();
            if (materialIds.Count == 0 || stocking.Count == 0)
            {
                return rows;
            }

            Dictionary<(Guid MaterialId, Guid LocationId), decimal> onHand = (await _repository.InventoryBalance
                    .FindByCondition(x => materialIds.Contains(x.MaterialId) && x.IsActive)
                    .Select(x => new { x.MaterialId, x.LocationId, x.OnHandQty })
                    .ToListAsync(cancellationToken))
                .GroupBy(x => (x.MaterialId, x.LocationId))
                .ToDictionary(x => x.Key, x => x.Sum(row => row.OnHandQty));

            Dictionary<Guid, MaterialEntity> byId = materials.ToDictionary(x => x.Id);
            foreach (KeyValuePair<Guid, List<SilaMaterialLocationDto>> pair in stocking.OrderBy(x => byId.TryGetValue(x.Key, out MaterialEntity? m) ? m.MaterialCode : string.Empty))
            {
                if (!byId.TryGetValue(pair.Key, out MaterialEntity? material) || !SilaMaterialRules.HoldsStock(material))
                {
                    continue;
                }

                string baseUom = UomConverter.BaseUomOf(material);
                foreach (SilaMaterialLocationDto location in pair.Value.OrderBy(x => x.PlantCode).ThenBy(x => x.LocationCode))
                {
                    onHand.TryGetValue((material.Id, location.LocationId), out decimal qty);
                    rows.Add(new SilaInventoryExcelRow
                    {
                        MaterialCode = material.MaterialCode ?? string.Empty,
                        Plant = location.PlantCode ?? string.Empty,
                        StorageLocation = location.LocationCode,
                        OnHandQty = qty,
                        Uom = baseUom
                    });
                }
            }

            return rows;
        }
    }
}
