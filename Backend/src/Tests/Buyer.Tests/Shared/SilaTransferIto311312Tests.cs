using System.Text.Json;
using Buyer.Application.Features.Shared;
using Buyer.Domain.Entities;
using Xunit;

namespace Buyer.Tests.Shared
{
    /// <summary>Contract checks for S4 - Transfer Stock 311 create body and 312 reversal body (no live SAP).</summary>
    public class SilaTransferIto311312Tests
    {
        [Fact]
        public void SamePlantTransfer_Uses_S4_Transfer_Stock_311_Code04()
        {
            Assert.Equal(SilaInventorySap.API_TRANSFER, SilaInventorySap.SamePlantTransfer.ApiName);
            Assert.Equal("04", SilaInventorySap.SamePlantTransfer.GoodsMovementCode);
            Assert.Equal("311", SilaInventorySap.SamePlantTransfer.GoodsMovementType);
            Assert.Contains(SilaInventorySap.API_TRANSFER_LEGACY, SilaInventorySap.ApiNamesFor(SilaInventorySap.SamePlantTransfer));
        }

        [Fact]
        public void SamePlantTransferReversal_Uses_S4_Transfer_Stock_312_Code06()
        {
            Assert.Equal(SilaInventorySap.API_TRANSFER, SilaInventorySap.SamePlantTransferReversal.ApiName);
            Assert.Equal("06", SilaInventorySap.SamePlantTransferReversal.GoodsMovementCode);
            Assert.Equal("312", SilaInventorySap.SamePlantTransferReversal.GoodsMovementType);
        }

        [Fact]
        public void TryBuildTransferReversal_Swaps_Storage_Locations_And_Uses_312()
        {
            ItemBuyerMaster material = new ItemBuyerMaster
            {
                Id = Guid.NewGuid(),
                MaterialCode = "1000000",
                Description = "Test",
                BaseUnitOfMeasure = "EA",
                InventoryType = "STOCK",
                IsInventoryItem = true,
                IsActive = true
            };
            Dictionary<Guid, List<MaterialUomConversion>> conversions = new();
            List<SilaInventorySap.TransferLine> lines = new()
            {
                new SilaInventorySap.TransferLine(material, 2m, "EA")
            };

            string? problem = SilaInventorySap.TryBuildTransferReversal(
                new DateTime(2026, 10, 16),
                "1060",
                "FL01",
                "1060",
                "FL10",
                "1060",
                "1060",
                "ITO-1",
                lines,
                conversions,
                out string? body,
                out SilaInventorySap.Rule? rule);

            Assert.Null(problem);
            Assert.NotNull(body);
            Assert.Equal("312", rule!.GoodsMovementType);
            using JsonDocument json = JsonDocument.Parse(body!);
            JsonElement line = json.RootElement.GetProperty("to_MaterialDocumentItem").GetProperty("results")[0];
            // Reversal posts from original destination back to original source.
            Assert.Equal("FL10", line.GetProperty("StorageLocation").GetString());
            Assert.Equal("FL01", line.GetProperty("IssuingOrReceivingStorageLoc").GetString());
            Assert.Equal("312", line.GetProperty("GoodsMovementType").GetString());
        }

        [Fact]
        public void DecideTransfer_CrossPlant_DoesNotSelect_311()
        {
            string? problem = SilaInventorySap.DecideTransfer("1060", "FL01", "1050", "FJ01", "1060", "1050", out SilaInventorySap.Rule? rule);
            Assert.Null(problem);
            Assert.Equal("301", rule!.GoodsMovementType);
            Assert.NotEqual("311", rule.GoodsMovementType);
        }
    }
}
