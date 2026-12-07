using System.Text.Json;
using Buyer.Application.Features.Shared;
using Buyer.Domain.Common;
using Buyer.Domain.Entities;
using Xunit;

namespace Buyer.Tests.Shared
{
    /// <summary>
    /// Contract checks for store→outlet goods issue (311/301), waste (FIVE_STOCK_WASTE_UPDATE),
    /// and stock adjustment (Z01 Goods Issue / Z02 Positive Adjustment). No live SAP.
    /// </summary>
    public class SilaGoodsIssueWasteAdjustmentTests
    {
        [Fact]
        public void GoodsIssue_StoreToOutlet_SamePlant_Builds_311_Transfer()
        {
            ItemBuyerMaster material = Stock("1000001", "EA");
            List<SilaInventorySap.TransferLine> lines = new()
            {
                new SilaInventorySap.TransferLine(material, 3m, "EA")
            };

            string? problem = SilaInventorySap.TryBuildTransfer(
                new DateTime(2026, 10, 16),
                "1060",
                "CS01",
                "1060",
                "FL10",
                "1060",
                "1060",
                lines,
                new Dictionary<Guid, List<MaterialUomConversion>>(),
                out string? body,
                out SilaInventorySap.Rule? rule,
                "GI000001");

            Assert.Null(problem);
            Assert.NotNull(body);
            Assert.Equal(SilaInventorySap.API_TRANSFER, rule!.ApiName);
            Assert.Equal("311", rule.GoodsMovementType);
            using JsonDocument json = JsonDocument.Parse(body!);
            Assert.Equal("04", json.RootElement.GetProperty("GoodsMovementCode").GetString());
            JsonElement line = json.RootElement.GetProperty("to_MaterialDocumentItem").GetProperty("results")[0];
            Assert.Equal("311", line.GetProperty("GoodsMovementType").GetString());
            Assert.Equal("CS01", line.GetProperty("StorageLocation").GetString());
            Assert.Equal("FL10", line.GetProperty("IssuingOrReceivingStorageLoc").GetString());
            Assert.Equal("3.000", line.GetProperty("QuantityInEntryUnit").GetString());
            Assert.False(line.TryGetProperty("IssuingOrReceivingPlant", out _));
        }

        [Fact]
        public void GoodsIssue_StoreToOutlet_CrossPlant_Builds_301_Transfer()
        {
            ItemBuyerMaster material = Stock("1000001", "KG");
            List<SilaInventorySap.TransferLine> lines = new()
            {
                new SilaInventorySap.TransferLine(material, 1.5m, "KG")
            };

            string? problem = SilaInventorySap.TryBuildTransfer(
                new DateTime(2026, 10, 16),
                "1060",
                "CS01",
                "1050",
                "FJ01",
                "1060",
                "1050",
                lines,
                new Dictionary<Guid, List<MaterialUomConversion>>(),
                out string? body,
                out SilaInventorySap.Rule? rule,
                "GI000002");

            Assert.Null(problem);
            Assert.NotNull(body);
            Assert.Equal(SilaInventorySap.API_PLANT_TRANSFER, rule!.ApiName);
            Assert.Equal("301", rule.GoodsMovementType);
            using JsonDocument json = JsonDocument.Parse(body!);
            JsonElement line = json.RootElement.GetProperty("to_MaterialDocumentItem").GetProperty("results")[0];
            Assert.Equal("301", line.GetProperty("GoodsMovementType").GetString());
            Assert.Equal("1060", line.GetProperty("Plant").GetString());
            Assert.Equal("1050", line.GetProperty("IssuingOrReceivingPlant").GetString());
        }

        [Fact]
        public void Waste_Adjustment_Uses_FIVE_STOCK_WASTE_UPDATE_Z01_Out()
        {
            Assert.True(SilaInventorySap.IsWasteAdjustmentType("WASTE"));
            Assert.True(SilaInventorySap.IsWasteAdjustmentType("DAMAGE"));
            Assert.True(SilaInventorySap.IsWasteAdjustmentType("spoilage"));
            Assert.False(SilaInventorySap.IsWasteAdjustmentType("MANUAL_ADJUSTMENT"));
            Assert.False(SilaInventorySap.IsWasteAdjustmentType("OPENING_STOCK"));

            Assert.Equal(SilaInventorySap.API_WASTE, SilaInventorySap.WasteIssue.ApiName);
            Assert.Equal(SilaInventorySap.TYPE_Z01, SilaInventorySap.WasteIssue.GoodsMovementType);
            Assert.Equal(Common.SILA_DIRECTION_OUT, SilaInventorySap.DirectionForRule(SilaInventorySap.WasteIssue));
            Assert.Equal(Common.SILA_DIRECTION_OUT, SilaInventorySap.DirectionForMovement(SilaInventorySap.TYPE_Z01));

            ItemBuyerMaster material = Stock("1000002", "KG");
            string? problem = SilaInventorySap.TryBuildEffect(
                new DateTime(2026, 10, 16),
                "1060",
                "FL01",
                SilaInventorySap.WasteIssue,
                new[] { new SilaInventorySap.TransferLine(material, 2m, "KG") },
                new Dictionary<Guid, List<MaterialUomConversion>>(),
                out string? body,
                headerText: "WASTAGE",
                costCenter: "CC1060");

            Assert.Null(problem);
            Assert.NotNull(body);
            using JsonDocument json = JsonDocument.Parse(body!);
            Assert.Equal("03", json.RootElement.GetProperty("GoodsMovementCode").GetString());
            JsonElement line = json.RootElement.GetProperty("to_MaterialDocumentItem").GetProperty("results")[0];
            Assert.Equal("Z01", line.GetProperty("GoodsMovementType").GetString());
            Assert.Equal("2.000", line.GetProperty("QuantityInEntryUnit").GetString());
            Assert.Equal("CC1060", line.GetProperty("CostCenter").GetString());
        }

        [Fact]
        public void Waste_Reversal_Uses_FIVE_STOCK_WASTE_UPDATE_Z02_In()
        {
            Assert.Equal(SilaInventorySap.TYPE_Z02, SilaInventorySap.WasteReversal.GoodsMovementType);
            Assert.Equal(Common.SILA_DIRECTION_IN, SilaInventorySap.DirectionForRule(SilaInventorySap.WasteReversal));
            Assert.Equal(Common.SILA_DIRECTION_IN, SilaInventorySap.DirectionForMovement(SilaInventorySap.TYPE_Z02));

            ItemBuyerMaster material = Stock("1000002", "KG");
            string? problem = SilaInventorySap.TryBuildEffect(
                new DateTime(2026, 10, 16),
                "1060",
                "FL01",
                SilaInventorySap.WasteReversal,
                new[] { new SilaInventorySap.TransferLine(material, 1m, "KG") },
                new Dictionary<Guid, List<MaterialUomConversion>>(),
                out string? body,
                headerText: "WASTE REVERSAL",
                costCenter: "CC1060");

            Assert.Null(problem);
            Assert.NotNull(body);
            using JsonDocument json = JsonDocument.Parse(body!);
            JsonElement line = json.RootElement.GetProperty("to_MaterialDocumentItem").GetProperty("results")[0];
            Assert.Equal("Z02", line.GetProperty("GoodsMovementType").GetString());
        }

        [Fact]
        public void Stock_Adjustment_Out_Uses_Goods_Issue_Z01_In_Uses_Positive_Adjustment_Z02()
        {
            Assert.Equal(SilaInventorySap.API_GOODS_ISSUE, SilaInventorySap.ForDirection(Common.SILA_DIRECTION_OUT).ApiName);
            Assert.Equal(SilaInventorySap.TYPE_Z01, SilaInventorySap.ForDirection(Common.SILA_DIRECTION_OUT).GoodsMovementType);
            Assert.Equal(SilaInventorySap.API_POSITIVE_ADJUSTMENT, SilaInventorySap.ForDirection(Common.SILA_DIRECTION_IN).ApiName);
            Assert.Equal(SilaInventorySap.TYPE_Z02, SilaInventorySap.ForDirection(Common.SILA_DIRECTION_IN).GoodsMovementType);
            Assert.Contains(SilaInventorySap.API_GOODS_ISSUE_LEGACY, SilaInventorySap.ApiNamesFor(SilaInventorySap.GoodsIssue));
            Assert.Contains(SilaInventorySap.API_POSITIVE_ADJUSTMENT_LEGACY, SilaInventorySap.ApiNamesFor(SilaInventorySap.PositiveAdjustment));

            ItemBuyerMaster material = Stock("1000003", "EA");
            string? outProblem = SilaInventorySap.TryBuildEffect(
                new DateTime(2026, 10, 16),
                "1060",
                "FL19",
                SilaInventorySap.GoodsIssue,
                new[] { new SilaInventorySap.TransferLine(material, 4m, "EA") },
                new Dictionary<Guid, List<MaterialUomConversion>>(),
                out string? outBody,
                costCenter: "CC-OUT");
            Assert.Null(outProblem);
            using (JsonDocument json = JsonDocument.Parse(outBody!))
            {
                Assert.Equal("Z01", json.RootElement.GetProperty("to_MaterialDocumentItem").GetProperty("results")[0]
                    .GetProperty("GoodsMovementType").GetString());
            }

            string? inProblem = SilaInventorySap.TryBuildEffect(
                new DateTime(2026, 10, 16),
                "1060",
                "FL19",
                SilaInventorySap.PositiveAdjustment,
                new[] { new SilaInventorySap.TransferLine(material, 4m, "EA") },
                new Dictionary<Guid, List<MaterialUomConversion>>(),
                out string? inBody,
                costCenter: "CC-IN");
            Assert.Null(inProblem);
            using (JsonDocument json = JsonDocument.Parse(inBody!))
            {
                Assert.Equal("Z02", json.RootElement.GetProperty("to_MaterialDocumentItem").GetProperty("results")[0]
                    .GetProperty("GoodsMovementType").GetString());
            }
        }

        private static ItemBuyerMaster Stock(string code, string uom) => new()
        {
            Id = Guid.NewGuid(),
            MaterialCode = code,
            BaseUnitOfMeasure = uom,
            InventoryType = "STOCK",
            IsInventoryItem = true,
            IsActive = true
        };
    }
}
