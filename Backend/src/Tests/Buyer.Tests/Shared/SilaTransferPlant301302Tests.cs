using System.Text.Json;
using Buyer.Application.Features.Shared;
using Buyer.Domain.Entities;
using Xunit;

namespace Buyer.Tests.Shared
{
    /// <summary>Contract checks for S4 - Plant Transfer Stock 301/302 (no live SAP).</summary>
    public class SilaTransferPlant301302Tests
    {
        [Fact]
        public void PlantTransfer_Uses_S4_Plant_Transfer_Stock_301_Code04()
        {
            Assert.Equal(SilaInventorySap.API_PLANT_TRANSFER, SilaInventorySap.PlantTransfer.ApiName);
            Assert.Equal("04", SilaInventorySap.PlantTransfer.GoodsMovementCode);
            Assert.Equal("301", SilaInventorySap.PlantTransfer.GoodsMovementType);
            Assert.True(SilaInventorySap.PlantTransfer.ReceivingPlant);
            Assert.Contains(SilaInventorySap.API_PLANT_TRANSFER_LEGACY, SilaInventorySap.ApiNamesFor(SilaInventorySap.PlantTransfer));
        }

        [Fact]
        public void PlantTransferReversal_Uses_S4_Plant_Transfer_Stock_302_Code06()
        {
            Assert.Equal(SilaInventorySap.API_PLANT_TRANSFER, SilaInventorySap.PlantTransferReversal.ApiName);
            Assert.Equal("06", SilaInventorySap.PlantTransferReversal.GoodsMovementCode);
            Assert.Equal("302", SilaInventorySap.PlantTransferReversal.GoodsMovementType);
            Assert.True(SilaInventorySap.PlantTransferReversal.ReceivingPlant);
        }

        [Fact]
        public void TryBuildTransfer_CrossCompany_Uses_301_With_Receiving_Plant()
        {
            ItemBuyerMaster material = Stock("1000001", "KG");
            List<SilaInventorySap.TransferLine> lines = new() { new SilaInventorySap.TransferLine(material, 1.5m, "KG") };

            string? problem = SilaInventorySap.TryBuildTransfer(
                new DateTime(2026, 10, 16),
                "1060",
                "FL01",
                "1050",
                "FJ01",
                "1060",
                "1050",
                lines,
                new Dictionary<Guid, List<MaterialUomConversion>>(),
                out string? body,
                out SilaInventorySap.Rule? rule,
                "ITO-P2P");

            Assert.Null(problem);
            Assert.NotNull(body);
            Assert.Equal("301", rule!.GoodsMovementType);
            using JsonDocument json = JsonDocument.Parse(body!);
            JsonElement line = json.RootElement.GetProperty("to_MaterialDocumentItem").GetProperty("results")[0];
            Assert.Equal("301", line.GetProperty("GoodsMovementType").GetString());
            Assert.Equal("1060", line.GetProperty("Plant").GetString());
            Assert.Equal("FL01", line.GetProperty("StorageLocation").GetString());
            Assert.Equal("1050", line.GetProperty("IssuingOrReceivingPlant").GetString());
            Assert.Equal("FJ01", line.GetProperty("IssuingOrReceivingStorageLoc").GetString());
        }

        [Fact]
        public void TryBuildTransferReversal_CrossCompany_Uses_302_From_Destination()
        {
            ItemBuyerMaster material = Stock("1000001", "KG");
            List<SilaInventorySap.TransferLine> lines = new() { new SilaInventorySap.TransferLine(material, 1.5m, "KG") };

            string? problem = SilaInventorySap.TryBuildTransferReversal(
                new DateTime(2026, 10, 16),
                "1060",
                "FL01",
                "1050",
                "FJ01",
                "1060",
                "1050",
                "ITO-P2P",
                lines,
                new Dictionary<Guid, List<MaterialUomConversion>>(),
                out string? body,
                out SilaInventorySap.Rule? rule);

            Assert.Null(problem);
            Assert.NotNull(body);
            Assert.Equal("302", rule!.GoodsMovementType);
            using JsonDocument json = JsonDocument.Parse(body!);
            JsonElement line = json.RootElement.GetProperty("to_MaterialDocumentItem").GetProperty("results")[0];
            Assert.Equal("302", line.GetProperty("GoodsMovementType").GetString());
            // Reversal starts at original destination plant/sloc.
            Assert.Equal("1050", line.GetProperty("Plant").GetString());
            Assert.Equal("FJ01", line.GetProperty("StorageLocation").GetString());
            Assert.Equal("1060", line.GetProperty("IssuingOrReceivingPlant").GetString());
            Assert.Equal("FL01", line.GetProperty("IssuingOrReceivingStorageLoc").GetString());
        }

        private static ItemBuyerMaster Stock(string code, string uom) => new()
        {
            Id = Guid.NewGuid(),
            MaterialCode = code,
            Description = code,
            BaseUnitOfMeasure = uom,
            InventoryType = "STOCK",
            IsInventoryItem = true,
            IsActive = true
        };
    }
}
