using Buyer.Domain.Common;
using Buyer.Domain.Dtos;
using Buyer.Domain.Entities;
using Buyer.Infrastructure.Contracts.IRepository;
using Microsoft.EntityFrameworkCore;
using SharedKernel.LoggerServices;

namespace Buyer.Application.Features.Shared
{
    /// <summary>
    /// Applies optional Inventory-sheet on-hand quantities as live stock-count adjustments
    /// (same ledger / Z01-Z02 path as Material Master Inventory tab edits).
    /// </summary>
    public static class SilaMaterialStockImport
    {
        public const string ACTION_STOCK = "STOCK";

        public static async Task ValidateAsync(
            IRepositoryWrapper repository,
            Guid buyerId,
            List<SilaInventoryExcelRow> inventoryRows,
            SilaMaterialImportPlan plan,
            List<SilaMaterialImportRowDto> resultRows,
            CancellationToken cancellationToken)
        {
            if (inventoryRows.Count == 0)
            {
                return;
            }

            List<string> codes = inventoryRows.Select(x => x.MaterialCode).Where(x => x.Length > 0)
                .Distinct(StringComparer.OrdinalIgnoreCase).ToList();
            foreach (string code in codes)
            {
                if (!plan.Materials.ContainsKey(code))
                {
                    ItemBuyerMaster? material = await repository.ItemBuyerMaster
                        .FindByCondition(x => x.BuyerId == buyerId && x.IsActive && x.MaterialCode == code)
                        .FirstOrDefaultAsync(cancellationToken);
                    if (material?.MaterialCode != null)
                    {
                        plan.Materials.TryAdd(material.MaterialCode.Trim(), material);
                    }
                }
            }

            List<SilaMaterialLocationDto> eligible = await SilaMaterialStocking.GetEligibleLocationsAsync(repository, buyerId, cancellationToken);
            Dictionary<(string Plant, string Code), SilaMaterialLocationDto> byPlantCode = eligible
                .GroupBy(x => (Plant: (x.PlantCode ?? string.Empty).Trim().ToUpperInvariant(), Code: x.LocationCode.Trim().ToUpperInvariant()))
                .ToDictionary(x => x.Key, x => x.First());
            Dictionary<string, List<SilaMaterialLocationDto>> byCode = eligible
                .GroupBy(x => x.LocationCode.Trim().ToUpperInvariant())
                .ToDictionary(x => x.Key, x => x.ToList(), StringComparer.OrdinalIgnoreCase);

            List<Guid> materialIds = plan.Materials.Values.Select(x => x.Id).Distinct().ToList();
            Dictionary<Guid, List<MaterialUomConversion>> conversions = await UomConverter.GetConversionsAsync(repository, materialIds, cancellationToken);
            plan.Conversions = conversions;

            foreach (SilaInventoryExcelRow row in inventoryRows)
            {
                SilaMaterialImportRowDto dto = new SilaMaterialImportRowDto
                {
                    Sheet = SilaMaterialExcel.INVENTORY_SHEET,
                    RowNumber = row.RowNumber,
                    MaterialCode = row.MaterialCode,
                    Action = SilaMaterialImportValidator.ACTION_INVALID,
                    Messages = new List<string>(row.Errors)
                };

                if (!plan.Materials.TryGetValue(row.MaterialCode, out ItemBuyerMaster? material))
                {
                    dto.Messages.Add($"Material {row.MaterialCode} was not found.");
                    resultRows.Add(dto);
                    continue;
                }

                if (!SilaMaterialRules.HoldsStock(material))
                {
                    dto.Messages.Add("Material is not an inventory stock item.");
                    resultRows.Add(dto);
                    continue;
                }

                SilaMaterialLocationDto? location = null;
                if (row.Plant.Length > 0 && byPlantCode.TryGetValue((row.Plant, row.StorageLocation), out SilaMaterialLocationDto? exact))
                {
                    location = exact;
                }
                else if (byCode.TryGetValue(row.StorageLocation, out List<SilaMaterialLocationDto>? matches))
                {
                    if (matches.Count == 1)
                    {
                        location = matches[0];
                    }
                    else if (row.Plant.Length > 0)
                    {
                        location = matches.FirstOrDefault(x => string.Equals(x.PlantCode, row.Plant, StringComparison.OrdinalIgnoreCase));
                    }
                    else if (matches.Count > 1)
                    {
                        dto.Messages.Add($"StorageLocation {row.StorageLocation} exists in multiple plants; set Plant.");
                    }
                }

                if (location == null && dto.Messages.Count == 0)
                {
                    dto.Messages.Add($"Storage location {row.StorageLocation} was not found{(row.Plant.Length > 0 ? $" in plant {row.Plant}" : string.Empty)}.");
                }

                if (dto.Messages.Count > 0 || location == null)
                {
                    resultRows.Add(dto);
                    continue;
                }

                row.MaterialId = material.Id;
                row.LocationId = location.LocationId;
                string uom = string.IsNullOrWhiteSpace(row.Uom) ? UomConverter.BaseUomOf(material) : row.Uom.Trim().ToUpperInvariant();
                row.Uom = uom;

                decimal? physicalBase = UomConverter.TryToBase(material, row.OnHandQty, uom, conversions);
                if (physicalBase == null)
                {
                    dto.Messages.Add($"No UOM conversion between {uom} and {UomConverter.BaseUomOf(material)}.");
                    resultRows.Add(dto);
                    continue;
                }

                InventoryBalance? balance = await repository.InventoryBalance
                    .FindFirstByConditionAsync(x => x.LocationId == location.LocationId && x.MaterialId == material.Id && x.IsActive);
                decimal onHand = balance?.OnHandQty ?? 0m;

                if (Math.Abs(physicalBase.Value - onHand) < 0.0001m)
                {
                    dto.Action = SilaMaterialImportValidator.ACTION_UNCHANGED;
                    dto.Messages.Add($"On hand already {onHand:0.####} {UomConverter.BaseUomOf(material)}.");
                    resultRows.Add(dto);
                    continue;
                }

                dto.Action = ACTION_STOCK;
                dto.Messages.Add($"Set on hand to {row.OnHandQty:0.####} {uom} at {location.LocationCode} (was {onHand:0.####}).");
                plan.StockRows.Add(row);
                // Ensure location assignment so stock can be held there.
                if (!plan.StockingByLocation.TryGetValue(location.LocationId, out HashSet<Guid>? set))
                {
                    set = new HashSet<Guid>();
                    plan.StockingByLocation[location.LocationId] = set;
                }

                set.Add(material.Id);
                resultRows.Add(dto);
            }
        }

        public static async Task ApplyAsync(
            IRepositoryWrapper repository,
            ILoggerManager logger,
            Guid buyerId,
            Guid userId,
            SilaMaterialImportPlan plan,
            CancellationToken cancellationToken)
        {
            if (plan.StockRows.Count == 0)
            {
                return;
            }

            Dictionary<Guid, List<MaterialUomConversion>> conversions = plan.Conversions;
            foreach (SilaInventoryExcelRow row in plan.StockRows)
            {
                if (row.MaterialId == null || row.LocationId == null || !plan.Materials.TryGetValue(row.MaterialCode, out ItemBuyerMaster? material))
                {
                    continue;
                }

                string uom = string.IsNullOrWhiteSpace(row.Uom) ? UomConverter.BaseUomOf(material) : row.Uom!;
                decimal physicalBase = UomConverter.ToBase(logger, material, row.OnHandQty, uom, conversions);
                InventoryBalance? balance = await repository.InventoryBalance
                    .FindFirstByConditionAsync(x => x.LocationId == row.LocationId && x.MaterialId == material.Id && x.IsActive);
                decimal onHand = balance?.OnHandQty ?? 0m;
                decimal variance = physicalBase - onHand;
                if (Math.Abs(variance) < 0.0001m)
                {
                    continue;
                }

                string direction = variance > 0 ? Common.SILA_DIRECTION_IN : Common.SILA_DIRECTION_OUT;
                SilaInventorySap.Rule rule = SilaInventorySap.ForDirection(direction);
                string reason = $"Excel Inventory import {material.MaterialCode} @ {row.StorageLocation}: physical {physicalBase:0.####} vs book {onHand:0.####}";
                string adjustmentNumber = await DocumentNumber.NextAsync(repository, buyerId, DocumentNumber.ADJUSTMENT, 6, cancellationToken);
                StockAdjustment adjustment = new StockAdjustment
                {
                    Id = Guid.NewGuid(),
                    BuyerId = buyerId,
                    AdjustmentNumber = adjustmentNumber,
                    LocationId = row.LocationId.Value,
                    AdjustmentType = Common.SILA_TXN_STOCK_COUNT_ADJUSTMENT,
                    Reason = reason,
                    PostedBy = userId,
                    IsActive = true
                };
                repository.StockAdjustment.Create(adjustment);
                repository.StockAdjustmentItem.Create(new StockAdjustmentItem
                {
                    Id = Guid.NewGuid(),
                    StockAdjustmentId = adjustment.Id,
                    MaterialId = material.Id,
                    MaterialCode = material.MaterialCode ?? string.Empty,
                    MaterialName = material.Description ?? material.MaterialCode ?? string.Empty,
                    Quantity = row.OnHandQty,
                    Uom = uom,
                    BaseQuantity = physicalBase,
                    IsActive = true
                });

                InventoryLedger ledger = new InventoryLedger(repository, buyerId, userId);
                await ledger.PostAsync(new InventoryMovement
                {
                    LocationId = row.LocationId.Value,
                    Material = material,
                    Direction = direction,
                    TransactionType = Common.SILA_TXN_STOCK_COUNT_ADJUSTMENT,
                    BaseQuantity = Math.Abs(variance),
                    EnteredQuantity = Math.Abs(variance),
                    EnteredUom = UomConverter.BaseUomOf(material),
                    ReferenceType = Common.SILA_REF_ADJUSTMENT,
                    ReferenceId = adjustment.Id,
                    ReferenceNumber = adjustment.AdjustmentNumber,
                    Reason = reason
                }, cancellationToken);

                InventoryErpPosting posting = ledger.QueueErpPosting(
                    Common.SILA_REF_ADJUSTMENT,
                    adjustment.Id,
                    adjustment.AdjustmentNumber,
                    row.LocationId.Value,
                    rule.GoodsMovementType);
                posting.IntegrationSystem = rule.ApiName;
                ledger.AddEvent(Common.SILA_REF_ADJUSTMENT, adjustment.Id, "STOCK_COUNT", $"{rule.GoodsMovementType}: {variance:0.####}");
            }
        }

        /// <summary>Recount preview totals after Inventory sheet rows are appended.</summary>
        public static void RefreshResultCounts(SilaMaterialImportPlan plan)
        {
            SilaMaterialImportResultDto result = plan.Result;
            List<SilaMaterialImportRowDto> rows = result.Rows;
            result.TotalRows = rows.Count;
            result.InvalidRows = rows.Count(x => x.Action == SilaMaterialImportValidator.ACTION_INVALID);
            result.ValidRows = result.TotalRows - result.InvalidRows;
            result.ChangedRows = rows.Count(x => x.Action == SilaMaterialImportValidator.ACTION_CHANGE);
            result.UnchangedRows = rows.Count(x => x.Action == SilaMaterialImportValidator.ACTION_UNCHANGED);
            result.PriceChanges = plan.PriceRows.Count;
            result.LocationAssignments = plan.LocationAssignments;
            result.Conversions = plan.NewConversions.Count + plan.UpdatedConversions.Count;
            result.StockUpdates = plan.StockRows.Count;
            result.Rows = rows
                .OrderBy(x => x.Action == SilaMaterialImportValidator.ACTION_INVALID ? 0 : 1)
                .ThenBy(x => x.Sheet)
                .ThenBy(x => x.RowNumber)
                .Take(500)
                .ToList();
        }
    }
}
