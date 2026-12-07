using System.Globalization;
using System.Text.Json;
using Buyer.Application.Contracts;
using Buyer.Application.Features.Shared;
using Buyer.Domain.Common;
using Buyer.Domain.Dtos;
using Buyer.Domain.Entities;
using Buyer.Infrastructure.Contracts.IRepository;
using ClosedXML.Excel;
using MediatR;
using Microsoft.EntityFrameworkCore;
using SharedKernel.ExceptionHandler;
using SharedKernel.LoggerServices;

namespace Buyer.Application.Features.Queries.ExportSilaTransfers
{
    /// <summary>Styling shared by the SILA ME report workbooks.</summary>
    public static class SilaReportWorkbook
    {
        public const string CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
        public const int MAX_ROWS = 20000;
        public const int MAX_COLUMNS = 60;

        public static void Header(IXLWorksheet sheet, int row, IReadOnlyList<string> headers)
        {
            for (int i = 0; i < headers.Count; i++)
            {
                IXLCell cell = sheet.Cell(row, i + 1);
                cell.Value = headers[i];
                cell.Style.Font.Bold = true;
                cell.Style.Font.FontColor = XLColor.White;
                cell.Style.Fill.BackgroundColor = XLColor.FromHtml("#1d4ed8");
            }

            sheet.SheetView.FreezeRows(row);
        }

        public static void Cell(IXLCell cell, object? value)
        {
            switch (value)
            {
                case null:
                    break;
                case decimal d:
                    cell.Value = d;
                    break;
                case double n:
                    cell.Value = n;
                    break;
                case int i:
                    cell.Value = i;
                    break;
                case DateTime date:
                    cell.Value = date;
                    cell.Style.DateFormat.Format = "yyyy-mm-dd hh:mm";
                    break;
                default:
                    cell.Value = value.ToString() ?? string.Empty;
                    break;
            }
        }

        public static byte[] Save(XLWorkbook workbook)
        {
            using MemoryStream stream = new MemoryStream();
            workbook.SaveAs(stream);
            return stream.ToArray();
        }

        /// <summary>A sheet name Excel accepts: at most 31 characters and none of : \ / ? * [ ].</summary>
        public static string SheetName(string? name, string fallback)
        {
            string text = new string((name ?? string.Empty).Where(c => !"[]:*?/\\".Contains(c)).ToArray()).Trim();
            if (text.Length == 0)
            {
                text = fallback;
            }

            return text.Length > 31 ? text[..31] : text;
        }
    }

    public class ExportSilaTransfersQuery : IRequest<byte[]>
    {
        public Guid OrganizationId { get; set; }
        public Guid UserId { get; set; }
        public Guid RoleId { get; set; }
        public DateTime? FromDate { get; set; }
        public DateTime? ToDate { get; set; }
        public string? Status { get; set; }
        public string? Mode { get; set; }
        public Guid? FromLocationId { get; set; }
        public Guid? ToLocationId { get; set; }
    }

    /// <summary>
    /// Internal transfer report: one sheet of transfers (people, locations, SAP material document, value) and one of lines,
    /// for every transfer the user raised or can see through the assigned locations.
    /// </summary>
    public class ExportSilaTransfersQueryHandler : IRequestHandler<ExportSilaTransfersQuery, byte[]>
    {
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;
        private readonly IIdentityApiClient _identityApiClient;

        public ExportSilaTransfersQueryHandler(IRepositoryWrapper repository, ILoggerManager logger, IIdentityApiClient identityApiClient)
        {
            _repository = repository;
            _logger = logger;
            _identityApiClient = identityApiClient;
        }

        public async Task<byte[]> Handle(ExportSilaTransfersQuery request, CancellationToken cancellationToken)
        {
            _logger.LogInfo($"Exporting transfers. UserId: {request.UserId}, From: {request.FromDate:yyyy-MM-dd}, To: {request.ToDate:yyyy-MM-dd}");
            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            List<Guid> locationIds = await SilaAccess.GetLocationIdsAsync(_repository, buyer.Id, request.UserId, request.RoleId, cancellationToken);

            DateTime to = (request.ToDate ?? DateTime.UtcNow).Date.AddDays(1);
            DateTime from = (request.FromDate ?? to.AddDays(-31)).Date;
            if (from >= to)
            {
                throw new BadRequestCustomException("The from date is after the to date.", "Pick a from date on or before the to date.");
            }

            Guid userId = request.UserId;
            IQueryable<InternalTransferOrder> query = _repository.InternalTransferOrder
                .FindByCondition(x => x.BuyerId == buyer.Id && x.IsActive && x.DateCreated >= from && x.DateCreated < to
                    && (x.RequestedBy == userId || locationIds.Contains(x.FromLocationId) || locationIds.Contains(x.ToLocationId)));
            if (!string.IsNullOrWhiteSpace(request.Status))
            {
                string[] statuses = request.Status.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                    .Select(x => x.ToUpperInvariant()).ToArray();
                query = query.Where(x => statuses.Contains(x.Status));
            }

            if (!string.IsNullOrWhiteSpace(request.Mode))
            {
                string mode = request.Mode.Trim().ToUpperInvariant();
                query = query.Where(x => x.Mode == mode);
            }

            if (request.FromLocationId != null)
            {
                Guid fromId = request.FromLocationId.Value;
                query = query.Where(x => x.FromLocationId == fromId);
            }

            if (request.ToLocationId != null)
            {
                Guid toId = request.ToLocationId.Value;
                query = query.Where(x => x.ToLocationId == toId);
            }

            List<InternalTransferOrder> transfers = await query
                .OrderByDescending(x => x.DateCreated)
                .Take(SilaReportWorkbook.MAX_ROWS)
                .ToListAsync(cancellationToken);
            List<Guid> ids = transfers.Select(x => x.Id).ToList();
            List<InternalTransferOrderItem> items = await _repository.InternalTransferOrderItem
                .FindByCondition(x => ids.Contains(x.InternalTransferOrderId) && x.IsActive)
                .ToListAsync(cancellationToken);
            Dictionary<Guid, string> locations = await SilaMovementLookup.GetLocationNamesAsync(
                _repository, buyer.Id, transfers.SelectMany(x => new[] { x.FromLocationId, x.ToLocationId }), cancellationToken);
            Dictionary<Guid, string> types = await _repository.InventoryLocation
                .FindByCondition(x => x.BuyerId == buyer.Id && transfers.Select(t => t.FromLocationId).Contains(x.Id))
                .ToDictionaryAsync(x => x.Id, x => x.LocationType, cancellationToken);
            Dictionary<Guid, string> users = await SilaMovementLookup.GetUserNamesAsync(
                _identityApiClient, _logger,
                transfers.Select(x => x.RequestedBy).Concat(transfers.Where(x => x.ReceivedBy != null).Select(x => x.ReceivedBy!.Value)),
                cancellationToken);
            SilaTransferFigures.CostBook book = await SilaTransferFigures.GetCostBookAsync(
                _repository, buyer.Id, transfers.Select(x => x.FromLocationId), items.Select(x => x.MaterialId), cancellationToken);
            Dictionary<Guid, (decimal? Value, string? Currency)> totals = SilaTransferFigures.Totals(transfers, items, book);
            Dictionary<Guid, InternalTransferOrder> byId = transfers.ToDictionary(x => x.Id);

            using XLWorkbook workbook = new XLWorkbook();
            IXLWorksheet summary = workbook.Worksheets.Add("Summary");
            summary.Cell(1, 1).Value = "Internal transfer report";
            summary.Cell(1, 1).Style.Font.Bold = true;
            summary.Cell(1, 1).Style.Font.FontSize = 14;
            summary.Cell(2, 1).Value = "Period";
            summary.Cell(2, 2).Value = $"{from:dd MMM yyyy} - {to.AddDays(-1):dd MMM yyyy}";
            summary.Cell(3, 1).Value = "Generated";
            summary.Cell(3, 2).Value = DateTime.UtcNow.ToString("dd MMM yyyy HH:mm", CultureInfo.InvariantCulture) + " UTC";
            summary.Cell(4, 1).Value = "Transfers";
            summary.Cell(4, 2).Value = transfers.Count;
            summary.Cell(5, 1).Value = "Lines";
            summary.Cell(5, 2).Value = items.Count;
            int row = 7;
            summary.Cell(row, 1).Value = "Status";
            summary.Cell(row, 2).Value = "Transfers";
            summary.Range(row, 1, row, 2).Style.Font.Bold = true;
            foreach (IGrouping<string, InternalTransferOrder> group in transfers.GroupBy(x => x.Status).OrderByDescending(x => x.Count()))
            {
                row++;
                summary.Cell(row, 1).Value = group.Key;
                summary.Cell(row, 2).Value = group.Count();
            }

            summary.Columns().AdjustToContents();

            IXLWorksheet sheet = workbook.Worksheets.Add("Transfers");
            string[] headers =
            {
                "ITO", "Mode", "Status", "From", "From type", "To", "Requested by", "Requested for", "Receiving person", "Received by (user)",
                "Requested on", "Required by", "Approved on", "Dispatched on", "Received on", "Reason", "Lines", "Value", "Currency",
                "SAP material document", "Reversal status"
            };
            SilaReportWorkbook.Header(sheet, 1, headers);
            row = 1;
            foreach (InternalTransferOrder x in transfers)
            {
                row++;
                (decimal? Value, string? Currency) total = totals.TryGetValue(x.Id, out (decimal? Value, string? Currency) t) ? t : (null, null);
                object?[] values =
                {
                    x.ItoNumber, x.Mode, x.Status, locations.GetValueOrDefault(x.FromLocationId), types.GetValueOrDefault(x.FromLocationId),
                    locations.GetValueOrDefault(x.ToLocationId), SilaMovementLookup.NameOf(users, x.RequestedBy), x.RequestedForName,
                    x.ReceivingPersonName, x.ReceivedBy == null ? null : SilaMovementLookup.NameOf(users, x.ReceivedBy.Value),
                    x.DateCreated, x.RequiredBy, x.ApprovedOn, x.DispatchedOn, x.ReceivedOn, x.Reason,
                    items.Count(i => i.InternalTransferOrderId == x.Id), total.Value, total.Currency, x.SapMaterialDocument, x.ReversalStatus
                };
                for (int c = 0; c < values.Length; c++)
                {
                    SilaReportWorkbook.Cell(sheet.Cell(row, c + 1), values[c]);
                }
            }

            sheet.Columns().AdjustToContents(1, Math.Min(row, 200));

            IXLWorksheet lines = workbook.Worksheets.Add("Lines");
            string[] lineHeaders =
            {
                "ITO", "Status", "From", "To", "Material", "Description", "UOM", "Requested", "Approved", "Dispatched", "Received",
                "Variance", "Unit cost", "Line value", "SAP material document"
            };
            SilaReportWorkbook.Header(lines, 1, lineHeaders);
            row = 1;
            foreach (InternalTransferOrderItem item in items.OrderBy(x => byId[x.InternalTransferOrderId].ItoNumber).ThenBy(x => x.MaterialCode))
            {
                InternalTransferOrder transfer = byId[item.InternalTransferOrderId];
                row++;
                decimal? unit = book.UnitCost(transfer.FromLocationId, item.MaterialId);
                decimal effective = SilaTransferFigures.EffectiveQty(item);
                object?[] values =
                {
                    transfer.ItoNumber, transfer.Status, locations.GetValueOrDefault(transfer.FromLocationId), locations.GetValueOrDefault(transfer.ToLocationId),
                    item.MaterialCode, item.MaterialName, item.Uom, item.RequestedQty, item.ApprovedQty, item.DispatchedQty, item.ReceivedQty,
                    transfer.Status == Common.SILA_ITO_RECEIVED || transfer.Status == Common.SILA_ITO_DISCREPANCY ? item.ReceivedQty - item.DispatchedQty : null,
                    unit, unit == null ? null : Math.Round(unit.Value * effective, 2), transfer.SapMaterialDocument
                };
                for (int c = 0; c < values.Length; c++)
                {
                    SilaReportWorkbook.Cell(lines.Cell(row, c + 1), values[c]);
                }
            }

            lines.Columns().AdjustToContents(1, Math.Min(row, 200));
            return SilaReportWorkbook.Save(workbook);
        }
    }

    public class SilaTableExcelCommand : IRequest<byte[]>
    {
        public SilaTableExcelDto Request { get; set; } = new();
    }

    public class SilaTableExcelCommandHandler : IRequestHandler<SilaTableExcelCommand, byte[]>
    {
        private readonly ILoggerManager _logger;

        public SilaTableExcelCommandHandler(ILoggerManager logger)
        {
            _logger = logger;
        }

        public Task<byte[]> Handle(SilaTableExcelCommand request, CancellationToken cancellationToken)
        {
            SilaTableExcelDto table = request.Request;
            if (table.Columns.Count == 0 || table.Columns.Count > SilaReportWorkbook.MAX_COLUMNS)
            {
                throw new BadRequestCustomException("Report has no columns.", $"A report has between 1 and {SilaReportWorkbook.MAX_COLUMNS} columns.");
            }

            if (table.Rows.Count > SilaReportWorkbook.MAX_ROWS)
            {
                throw new BadRequestCustomException("Report is too large.", $"Export at most {SilaReportWorkbook.MAX_ROWS} rows. Narrow the filters.");
            }

            _logger.LogInfo($"Building report workbook. Rows: {table.Rows.Count}, Columns: {table.Columns.Count}");
            using XLWorkbook workbook = new XLWorkbook();
            IXLWorksheet sheet = workbook.Worksheets.Add(SilaReportWorkbook.SheetName(table.SheetName ?? table.Title, "Report"));
            int top = 1;
            if (!string.IsNullOrWhiteSpace(table.Title))
            {
                sheet.Cell(1, 1).Value = table.Title.Trim();
                sheet.Cell(1, 1).Style.Font.Bold = true;
                sheet.Cell(1, 1).Style.Font.FontSize = 14;
                top = 2;
                foreach (string line in (table.Subtitle ?? string.Empty).Split('\n', StringSplitOptions.RemoveEmptyEntries))
                {
                    sheet.Cell(top, 1).Value = line.Trim();
                    top++;
                }

                top++;
            }

            SilaReportWorkbook.Header(sheet, top, table.Columns);
            int row = top;
            foreach (List<JsonElement> source in table.Rows)
            {
                row++;
                for (int c = 0; c < table.Columns.Count && c < source.Count; c++)
                {
                    SilaReportWorkbook.Cell(sheet.Cell(row, c + 1), Convert(source[c]));
                }
            }

            sheet.Columns().AdjustToContents(top, Math.Min(row, top + 200));
            return Task.FromResult(SilaReportWorkbook.Save(workbook));
        }

        private static object? Convert(JsonElement value)
        {
            switch (value.ValueKind)
            {
                case JsonValueKind.Number:
                    return value.TryGetDecimal(out decimal d) ? d : value.GetDouble();
                case JsonValueKind.String:
                    return value.GetString();
                case JsonValueKind.True:
                    return "Yes";
                case JsonValueKind.False:
                    return "No";
                default:
                    return null;
            }
        }
    }

    public class UpdateSilaMaterialGroupDescriptionsCommand : IRequest<int>
    {
        public Guid OrganizationId { get; set; }
        public Guid UserId { get; set; }
        public List<SilaMaterialGroupDescriptionDto> Items { get; set; } = new();
    }

    /// <summary>Names the material groups (Beer, Whisky, Appetizer...): the description is kept on every material of the group.</summary>
    public class UpdateSilaMaterialGroupDescriptionsCommandHandler : IRequestHandler<UpdateSilaMaterialGroupDescriptionsCommand, int>
    {
        private const int MAX_ITEMS = 500;
        private readonly IRepositoryWrapper _repository;
        private readonly ILoggerManager _logger;

        public UpdateSilaMaterialGroupDescriptionsCommandHandler(IRepositoryWrapper repository, ILoggerManager logger)
        {
            _repository = repository;
            _logger = logger;
        }

        public async Task<int> Handle(UpdateSilaMaterialGroupDescriptionsCommand request, CancellationToken cancellationToken)
        {
            if (request.Items.Count == 0 || request.Items.Count > MAX_ITEMS)
            {
                throw new BadRequestCustomException("No group descriptions.", $"Send between 1 and {MAX_ITEMS} material groups.");
            }

            BuyerBusinessProfile buyer = await SilaAccess.GetBuyerAsync(_repository, _logger, request.OrganizationId);
            int updated = 0;
            DateTime now = DateTime.UtcNow;
            foreach (SilaMaterialGroupDescriptionDto item in request.Items)
            {
                string group = (item.Group ?? string.Empty).Trim();
                if (group.Length == 0)
                {
                    continue;
                }

                string? description = item.Description?.ReplaceLineEndings(" ").Trim();
                SilaInputRules.MaxLength(_logger, description, SilaInputRules.NAME_LENGTH, "group description");
                string? value = string.IsNullOrEmpty(description) ? null : description;
                updated += await _repository.ItemBuyerMaster
                    .FindByCondition(x => x.BuyerId == buyer.Id && x.IsActive && x.MaterialGroup == group && x.MaterialGroupDescription != value)
                    .ExecuteUpdateAsync(
                        s => s.SetProperty(x => x.MaterialGroupDescription, value)
                              .SetProperty(x => x.DateUpdated, now)
                              .SetProperty(x => x.UpdatedBy, request.UserId),
                        cancellationToken);
            }

            _logger.LogInfo($"Material group descriptions saved. Groups: {request.Items.Count}, Materials: {updated}, UserId: {request.UserId}");
            return updated;
        }
    }
}
