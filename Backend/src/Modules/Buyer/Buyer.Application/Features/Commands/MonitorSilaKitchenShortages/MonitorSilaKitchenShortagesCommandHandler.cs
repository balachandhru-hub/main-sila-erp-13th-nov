using Buyer.Application.Features.Shared;
using Buyer.Domain.Common;
using Buyer.Domain.Dtos;
using Buyer.Domain.Entities;
using Buyer.Infrastructure.Contracts.IRepository;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SharedKernel.LoggerServices;

namespace Buyer.Application.Features.Commands.MonitorSilaKitchenShortages
{
    /// <summary>
    /// Incremental monitor: recent submitted stock-count lines with a verified physical quantity
    /// at locations where automatic MSE is enabled. Low-stock-only conditions are never treated
    /// as unexplained shortages (EvaluateAsync enforces physical count + thresholds).
    /// </summary>
    public class MonitorSilaKitchenShortagesCommandHandler : IRequestHandler<MonitorSilaKitchenShortagesCommand, int>
    {
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;

        public MonitorSilaKitchenShortagesCommandHandler(IRepositoryWrapper repository, ILoggerManager logger)
        {
            _repository = repository;
            _logger = logger;
        }

        public async Task<int> Handle(MonitorSilaKitchenShortagesCommand request, CancellationToken cancellationToken)
        {
            DateTime since = DateTime.UtcNow.AddDays(-3);
            List<StockCount> counts = await _repository.StockCount
                .FindByCondition(x =>
                    x.IsActive
                    && x.SubmittedOn != null
                    && x.SubmittedOn >= since
                    && (request.BuyerId == null || x.BuyerId == request.BuyerId)
                    && (x.Status == Common.SILA_COUNT_SUBMITTED
                        || x.Status == Common.SILA_COUNT_ENQUIRY_PENDING
                        || x.Status == Common.SILA_COUNT_POSTED))
                .ToListAsync(cancellationToken);
            if (counts.Count == 0)
            {
                return 0;
            }

            List<Guid> countIds = counts.Select(x => x.Id).ToList();
            Dictionary<Guid, StockCount> countById = counts.ToDictionary(x => x.Id);
            List<StockCountItem> items = await _repository.StockCountItem
                .FindByCondition(x => x.IsActive && countIds.Contains(x.StockCountId) && x.CountedQty != null)
                .ToListAsync(cancellationToken);

            List<Guid> locationIds = counts.Select(x => x.LocationId).Distinct().ToList();
            Dictionary<Guid, InventoryLocation> locations = await _repository.InventoryLocation
                .FindByCondition(x => x.IsActive && locationIds.Contains(x.Id))
                .ToDictionaryAsync(x => x.Id, cancellationToken);

            int createdOrUpdated = 0;
            foreach (StockCountItem item in items)
            {
                if (!countById.TryGetValue(item.StockCountId, out StockCount? count))
                {
                    continue;
                }
                if (!locations.TryGetValue(count.LocationId, out InventoryLocation? location))
                {
                    continue;
                }

                SilaKitchenOpsPolicyDto policy = SilaKitchenShortageMonitor.ResolvePolicy(location);
                if (!policy.AutomaticMseEnabled)
                {
                    continue;
                }

                decimal physical = item.CountedQty ?? 0m;
                decimal expected = item.SystemQty;
                // Net available treated as system qty at count cutoff; accounted consumption already reflected in system balance.
                SilaKitchenShortageEvaluateResultDto result = await SilaKitchenShortageMonitor.EvaluateAsync(
                    _repository,
                    _logger,
                    location.BuyerId,
                    Guid.Empty,
                    new SilaKitchenShortageEvaluateRequestDto
                    {
                        LocationId = location.Id,
                        MaterialId = item.MaterialId,
                        MaterialCode = item.MaterialCode,
                        MaterialName = item.MaterialName,
                        Uom = item.BaseUom,
                        ReconciliationPeriod = count.CountNumber,
                        OpeningStock = expected,
                        Receipts = 0,
                        AccountedConsumption = 0,
                        PhysicalStock = physical,
                        UnitPrice = item.UnitCost,
                        TriggerSource = "SCHEDULER_STOCK_COUNT",
                        EvidenceJson = $"{{\"stockCountId\":\"{count.Id}\",\"stockCountItemId\":\"{item.Id}\",\"countNumber\":\"{count.CountNumber}\"}}"
                    },
                    cancellationToken);

                if (result.CreatedNewEnquiry || result.DuplicateSuppressed)
                {
                    createdOrUpdated++;
                }
            }

            _logger.LogInfo(
                $"Kitchen shortage monitor done. Counts={counts.Count}, Lines={items.Count}, MseActions={createdOrUpdated}, BuyerId={request.BuyerId}");
            return createdOrUpdated;
        }
    }
}
