using System.Text.Json;
using Buyer.Domain.Common;
using Buyer.Domain.Dtos;
using Buyer.Domain.Entities;
using Buyer.Infrastructure.Contracts.IRepository;
using Microsoft.EntityFrameworkCore;
using SharedKernel.LoggerServices;

namespace Buyer.Application.Features.Shared
{
    /// <summary>
    /// Local kitchen shortage monitor — authoritative MSE creation without external LLM.
    /// Low stock and predicted shortage never create unexplained MSE documents.
    /// </summary>
    public static class SilaKitchenShortageMonitor
    {
        private static readonly JsonSerializerOptions JsonOptions = new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
            WriteIndented = false
        };

        public static SilaKitchenOpsPolicyDto ResolvePolicy(InventoryLocation location)
        {
            SilaKitchenOpsPolicyDocument doc = ParsePolicy(location.KitchenOpsPolicyJson);
            bool autoMse = location.AutomaticMseEnabled ?? doc.Shortage.AutomaticMseEnabled;
            decimal qtyTol = location.ShortageQtyTolerance ?? doc.Shortage.QuantityVarianceTolerance;
            decimal pctTol = location.ShortagePctTolerance ?? doc.Shortage.PercentageVarianceTolerance;
            decimal? finTol = location.ShortageFinancialTolerance ?? doc.Shortage.FinancialVarianceTolerance;
            string logic = string.IsNullOrWhiteSpace(location.ShortageThresholdLogic)
                ? doc.Shortage.ThresholdLogic
                : location.ShortageThresholdLogic!;
            bool physicalRequired = location.PhysicalCountRequiredForMse ?? doc.Shortage.PhysicalCountRequired;
            bool prValidation = location.PrValidationOnShortage ?? doc.Shortage.PrValidationEnabled;

            doc.Shortage.AutomaticMseEnabled = autoMse;
            doc.Shortage.QuantityVarianceTolerance = qtyTol;
            doc.Shortage.PercentageVarianceTolerance = pctTol;
            doc.Shortage.FinancialVarianceTolerance = finTol;
            doc.Shortage.ThresholdLogic = NormalizeLogic(logic);
            doc.Shortage.PhysicalCountRequired = physicalRequired;
            doc.Shortage.PrValidationEnabled = prValidation;

            Dictionary<string, string> sources = new Dictionary<string, string>
            {
                ["automaticMseEnabled"] = location.AutomaticMseEnabled != null ? "LOCATION" : "DEFAULT",
                ["shortageQtyTolerance"] = location.ShortageQtyTolerance != null ? "LOCATION" : "DEFAULT",
                ["shortagePctTolerance"] = location.ShortagePctTolerance != null ? "LOCATION" : "DEFAULT",
                ["shortageThresholdLogic"] = !string.IsNullOrWhiteSpace(location.ShortageThresholdLogic) ? "LOCATION" : "DEFAULT",
                ["physicalCountRequiredForMse"] = location.PhysicalCountRequiredForMse != null ? "LOCATION" : "DEFAULT",
                ["prValidationOnShortage"] = location.PrValidationOnShortage != null ? "LOCATION" : "DEFAULT",
                ["kitchenOpsPolicyJson"] = string.IsNullOrWhiteSpace(location.KitchenOpsPolicyJson) ? "DEFAULT" : "LOCATION"
            };

            return new SilaKitchenOpsPolicyDto
            {
                LocationId = location.Id,
                LocationCode = location.LocationCode,
                LocationName = location.LocationName,
                AutomaticMseEnabled = autoMse,
                ShortageQtyTolerance = qtyTol,
                ShortagePctTolerance = pctTol,
                ShortageFinancialTolerance = finTol,
                ShortageThresholdLogic = NormalizeLogic(logic),
                PhysicalCountRequiredForMse = physicalRequired,
                PrValidationOnShortage = prValidation,
                Policy = doc,
                FieldSources = sources
            };
        }

        public static void ApplyPolicyWrite(InventoryLocation location, SilaKitchenOpsPolicyWriteDto write)
        {
            if (write.AutomaticMseEnabled != null) location.AutomaticMseEnabled = write.AutomaticMseEnabled;
            if (write.ShortageQtyTolerance != null) location.ShortageQtyTolerance = write.ShortageQtyTolerance;
            if (write.ShortagePctTolerance != null) location.ShortagePctTolerance = write.ShortagePctTolerance;
            if (write.ShortageFinancialTolerance != null) location.ShortageFinancialTolerance = write.ShortageFinancialTolerance;
            if (write.ShortageThresholdLogic != null) location.ShortageThresholdLogic = NormalizeLogic(write.ShortageThresholdLogic);
            if (write.PhysicalCountRequiredForMse != null) location.PhysicalCountRequiredForMse = write.PhysicalCountRequiredForMse;
            if (write.PrValidationOnShortage != null) location.PrValidationOnShortage = write.PrValidationOnShortage;
            if (write.Policy != null)
            {
                location.KitchenOpsPolicyJson = JsonSerializer.Serialize(write.Policy, JsonOptions);
                location.AutomaticMseEnabled ??= write.Policy.Shortage.AutomaticMseEnabled;
                location.ShortageQtyTolerance ??= write.Policy.Shortage.QuantityVarianceTolerance;
                location.ShortagePctTolerance ??= write.Policy.Shortage.PercentageVarianceTolerance;
                location.ShortageFinancialTolerance ??= write.Policy.Shortage.FinancialVarianceTolerance;
                location.ShortageThresholdLogic ??= NormalizeLogic(write.Policy.Shortage.ThresholdLogic);
                location.PhysicalCountRequiredForMse ??= write.Policy.Shortage.PhysicalCountRequired;
                location.PrValidationOnShortage ??= write.Policy.Shortage.PrValidationEnabled;
            }
        }

        public static string BuildDiscrepancyReference(
            Guid buyerId, Guid locationId, Guid materialId, string? batch, string reconciliationPeriod)
        {
            string period = string.IsNullOrWhiteSpace(reconciliationPeriod)
                ? DateTime.UtcNow.ToString("yyyy-MM-dd")
                : reconciliationPeriod.Trim();
            string batchKey = string.IsNullOrWhiteSpace(batch) ? "-" : batch.Trim().ToUpperInvariant();
            return $"MSE|{buyerId:N}|{locationId:N}|{materialId:N}|{batchKey}|{period}";
        }

        public static async Task<SilaKitchenShortageEvaluateResultDto> EvaluateAsync(
            IRepositoryWrapper repository,
            ILoggerManager logger,
            Guid buyerId,
            Guid userId,
            SilaKitchenShortageEvaluateRequestDto request,
            CancellationToken cancellationToken)
        {
            InventoryLocation location = await SilaAccess.GetLocationAsync(repository, logger, buyerId, request.LocationId);
            SilaKitchenOpsPolicyDto policy = ResolvePolicy(location);

            decimal opening = Math.Max(0m, request.OpeningStock);
            decimal receipts = Math.Max(0m, request.Receipts);
            decimal transfersIn = Math.Max(0m, request.TransfersIn);
            decimal transfersOut = Math.Max(0m, request.TransfersOut);
            decimal accounted = Math.Max(0m, request.AccountedConsumption);
            decimal waste = Math.Max(0m, request.RecordedWaste);
            decimal totalAvailable = opening + receipts;
            decimal netAvailable = opening + receipts + transfersIn - transfersOut;
            decimal expectedClosing = netAvailable - accounted - waste;

            var result = new SilaKitchenShortageEvaluateResultDto
            {
                TotalAvailable = totalAvailable,
                ExpectedClosing = expectedClosing,
                InformationType = "CALCULATED DATA"
            };

            if (request.PhysicalStock == null)
            {
                result.AlertKind = "COUNT_CONFIRMATION_REQUIRED";
                result.Outcome = "COUNT_TASK";
                result.CountTaskHint = policy.PhysicalCountRequiredForMse
                    ? "Valid physical count required before unexplained shortage can be confirmed."
                    : "Physical stock unavailable — do not invent a confirmed unexplained shortage.";
                result.Message = result.CountTaskHint;
                logger.LogInfo($"Kitchen shortage monitor deferred (no physical). LocationId={location.Id}, Material={request.MaterialCode}");
                return result;
            }

            decimal physical = request.PhysicalStock.Value;
            decimal unexplained = expectedClosing - physical;
            if (unexplained > 0) result.UnexplainedShortage = unexplained;
            if (totalAvailable > 0 && unexplained > 0)
            {
                result.VariancePercent = Math.Round((unexplained / totalAvailable) * 100m, 4, MidpointRounding.AwayFromZero);
            }
            if (request.UnitPrice != null && unexplained > 0)
            {
                result.VarianceValue = Math.Round(unexplained * request.UnitPrice.Value, 4, MidpointRounding.AwayFromZero);
            }

            bool exceedsQty = unexplained > policy.ShortageQtyTolerance;
            bool exceedsPct = result.VariancePercent != null && result.VariancePercent > policy.ShortagePctTolerance;
            bool exceedsFin = policy.ShortageFinancialTolerance != null
                && result.VarianceValue != null
                && result.VarianceValue > policy.ShortageFinancialTolerance;
            bool unexplainedTriggered = policy.ShortageThresholdLogic == "AND"
                ? exceedsQty && exceedsPct
                : exceedsQty || exceedsPct || exceedsFin;

            if (!unexplainedTriggered || unexplained <= 0)
            {
                result.AlertKind = unexplained < 0 ? "SURPLUS" : "WITHIN_TOLERANCE";
                result.Outcome = "NO_MSE";
                result.Message = "Variance within tolerance or no unexplained shortage.";
                return result;
            }

            result.AlertKind = "UNEXPLAINED_SHORTAGE";

            if (!policy.AutomaticMseEnabled)
            {
                result.Outcome = "POLICY_DISABLED";
                result.Message = "Automatic MSE disabled for this location.";
                return result;
            }

            string discrepancy = BuildDiscrepancyReference(
                buyerId, location.Id, request.MaterialId, request.Batch, request.ReconciliationPeriod);

            // Prefer exact discrepancy key; otherwise reuse any open enquiry for the same location+material
            // so stock-count SE and kitchen-monitor evaluate never double-create.
            StockShortageEnquiry? existing = await repository.StockShortageEnquiry
                .FindFirstByConditionAsync(x =>
                    x.BuyerId == buyerId
                    && x.DiscrepancyReference == discrepancy
                    && x.IsActive);
            if (existing == null)
            {
                existing = await repository.StockShortageEnquiry
                    .FindFirstByConditionAsync(x =>
                        x.BuyerId == buyerId
                        && x.LocationId == location.Id
                        && x.MaterialId == request.MaterialId
                        && x.IsActive
                        && x.Status != Common.SILA_ENQUIRY_ACCEPTED
                        && x.Status != Common.SILA_ENQUIRY_REJECTED);
            }

            if (existing != null)
            {
                bool closed = existing.Status == Common.SILA_ENQUIRY_ACCEPTED
                    || existing.Status == Common.SILA_ENQUIRY_REJECTED;
                if (!closed)
                {
                    // Controlled evidence revision — do not overwrite approved response.
                    existing.ExpectedQty = expectedClosing;
                    existing.PhysicalQty = physical;
                    existing.TheoreticalConsumption = accounted;
                    existing.ShortageQty = unexplained;
                    existing.VariancePercent = result.VariancePercent;
                    existing.VarianceValue = result.VarianceValue;
                    existing.DiscrepancyReference ??= discrepancy;
                    existing.TriggerSource ??= string.IsNullOrWhiteSpace(request.TriggerSource)
                        ? "KITCHEN_MONITOR"
                        : request.TriggerSource.Trim();
                    if (string.IsNullOrWhiteSpace(existing.Response))
                    {
                        existing.EvidenceJson = MergeEvidence(existing.EvidenceJson, request.EvidenceJson);
                    }
                    repository.StockShortageEnquiry.Update(existing);
                    await repository.SaveAsync();

                    result.EnquiryId = existing.Id;
                    result.EnquiryNumber = existing.EnquiryNumber;
                    result.CreatedNewEnquiry = false;
                    result.DuplicateSuppressed = true;
                    result.Outcome = "EXISTING_MSE_UPDATED";
                    result.Message = $"Open enquiry {existing.EnquiryNumber} revised with latest evidence.";
                    return result;
                }
            }

            InventoryLedger ledger = new InventoryLedger(repository, buyerId, userId);
            string enquiryNumber = await DocumentNumber.NextAsync(
                repository, buyerId, DocumentNumber.SHORTAGE_ENQUIRY, 6, cancellationToken);

            var enquiry = new StockShortageEnquiry
            {
                Id = Guid.NewGuid(),
                BuyerId = buyerId,
                EnquiryNumber = enquiryNumber,
                StockCountId = Guid.Empty,
                StockCountItemId = Guid.Empty,
                MaterialId = request.MaterialId,
                MaterialCode = string.IsNullOrWhiteSpace(request.MaterialCode) ? "UNKNOWN" : request.MaterialCode.Trim(),
                MaterialName = string.IsNullOrWhiteSpace(request.MaterialName) ? request.MaterialCode : request.MaterialName.Trim(),
                LocationId = location.Id,
                ShortageQty = unexplained,
                Uom = string.IsNullOrWhiteSpace(request.Uom) ? "KG" : request.Uom.Trim(),
                Status = Common.SILA_ENQUIRY_SENT,
                DiscrepancyReference = discrepancy,
                TriggerSource = string.IsNullOrWhiteSpace(request.TriggerSource) ? "KITCHEN_MONITOR" : request.TriggerSource.Trim(),
                ExpectedQty = expectedClosing,
                PhysicalQty = physical,
                TheoreticalConsumption = accounted,
                VariancePercent = result.VariancePercent,
                VarianceValue = result.VarianceValue,
                ReconciliationPeriod = request.ReconciliationPeriod,
                PolicySnapshotJson = JsonSerializer.Serialize(policy, JsonOptions),
                EvidenceJson = request.EvidenceJson,
                IsActive = true
            };

            repository.StockShortageEnquiry.Create(enquiry);
            ledger.AddEvent(
                Common.SILA_REF_ENQUIRY,
                enquiry.Id,
                "SENT",
                $"Auto MSE {enquiry.EnquiryNumber}: expected {expectedClosing:0.####} physical {physical:0.####} unexplained {unexplained:0.####} {enquiry.Uom}");

            await ledger.RaiseAlertAsync(new InventoryAlert
            {
                AlertType = Common.SILA_ALERT_INVENTORY_VARIANCE,
                Severity = Common.SILA_SEVERITY_HIGH,
                Title = $"Material shortage enquiry: {enquiry.MaterialName}",
                Message = $"{enquiry.EnquiryNumber}: unexplained {unexplained:0.####} {enquiry.Uom} at {location.LocationName}. Chef justification required.",
                LocationId = location.Id,
                MaterialId = request.MaterialId,
                ReferenceType = Common.SILA_REF_ENQUIRY,
                ReferenceId = enquiry.Id,
                RecommendedAction = "Respond to Material Shortage Enquiry"
            }, cancellationToken);

            await repository.SaveAsync();

            result.EnquiryId = enquiry.Id;
            result.EnquiryNumber = enquiry.EnquiryNumber;
            result.CreatedNewEnquiry = true;
            result.DuplicateSuppressed = false;
            result.Outcome = "MSE_CREATED";
            result.Message = $"Material Shortage Enquiry {enquiry.EnquiryNumber} created automatically.";
            logger.LogInfo($"Automatic MSE created. EnquiryId={enquiry.Id}, Ref={discrepancy}");
            return result;
        }

        private static SilaKitchenOpsPolicyDocument ParsePolicy(string? json)
        {
            if (string.IsNullOrWhiteSpace(json)) return SilaKitchenOpsPolicyDocument.Defaults();
            try
            {
                return JsonSerializer.Deserialize<SilaKitchenOpsPolicyDocument>(json, JsonOptions)
                    ?? SilaKitchenOpsPolicyDocument.Defaults();
            }
            catch
            {
                return SilaKitchenOpsPolicyDocument.Defaults();
            }
        }

        private static string NormalizeLogic(string? logic)
        {
            string value = (logic ?? "OR").Trim().ToUpperInvariant();
            return value == "AND" ? "AND" : "OR";
        }

        private static string? MergeEvidence(string? existing, string? incoming)
        {
            if (string.IsNullOrWhiteSpace(incoming)) return existing;
            if (string.IsNullOrWhiteSpace(existing)) return incoming;
            return $"{existing}\n---\n{incoming}";
        }
    }
}
