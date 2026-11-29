using Buyer.Application.Features.Shared;
using Buyer.Domain.Dtos;

namespace Buyer.Tests.Shared
{
    public class SilaMaterialStockingTests
    {
        private static List<SilaMaterialLocationDto> Locations()
        {
            return new List<SilaMaterialLocationDto>
            {
                new() { LocationId = Guid.NewGuid(), LocationCode = "FJ01", PlantCode = "1050" },
                new() { LocationId = Guid.NewGuid(), LocationCode = "FJ02", PlantCode = "1050" },
                new() { LocationId = Guid.NewGuid(), LocationCode = "FL01", PlantCode = "1060" },
                new() { LocationId = Guid.NewGuid(), LocationCode = "DUP", PlantCode = "1050" },
                new() { LocationId = Guid.NewGuid(), LocationCode = "DUP", PlantCode = "1060" }
            };
        }

        [Fact]
        public void SplitList_TrimsUppercasesAndDropsDuplicates()
        {
            Assert.Equal(new[] { "1050", "1060", "FJ01" }, SilaMaterialStocking.SplitList(" 1050 ; 1060;;1050 ;fj01"));
            Assert.Empty(SilaMaterialStocking.SplitList("  "));
        }

        [Fact]
        public void Resolve_PlantOnly_ReturnsEveryLocationOfThePlant()
        {
            List<string> errors = new List<string>();
            List<SilaMaterialLocationDto> result = SilaMaterialStocking.Resolve(new List<string> { "1060" }, new List<string>(), Locations(), errors);
            Assert.Empty(errors);
            Assert.Equal(new[] { "FL01", "DUP" }.OrderBy(x => x), result.Select(x => x.LocationCode).OrderBy(x => x));
        }

        [Fact]
        public void Resolve_StorageLocationOutsideThePlant_IsAnError()
        {
            List<string> errors = new List<string>();
            List<SilaMaterialLocationDto> result = SilaMaterialStocking.Resolve(new List<string> { "1050" }, new List<string> { "FL01" }, Locations(), errors);
            Assert.Empty(result);
            Assert.Single(errors);
        }

        [Fact]
        public void Resolve_CodeInSeveralPlantsWithoutPlant_IsAmbiguous()
        {
            List<string> errors = new List<string>();
            SilaMaterialStocking.Resolve(new List<string>(), new List<string> { "DUP" }, Locations(), errors);
            Assert.Single(errors);

            errors.Clear();
            List<SilaMaterialLocationDto> result = SilaMaterialStocking.Resolve(new List<string> { "1060" }, new List<string> { "DUP", "FL01" }, Locations(), errors);
            Assert.Empty(errors);
            Assert.Equal(2, result.Count);
        }

        [Fact]
        public void Resolve_UnknownPlantAndLocation_AreReported()
        {
            List<string> errors = new List<string>();
            SilaMaterialStocking.Resolve(new List<string> { "9999" }, new List<string> { "NOPE" }, Locations(), errors);
            Assert.Equal(2, errors.Count);
        }
    }
}
