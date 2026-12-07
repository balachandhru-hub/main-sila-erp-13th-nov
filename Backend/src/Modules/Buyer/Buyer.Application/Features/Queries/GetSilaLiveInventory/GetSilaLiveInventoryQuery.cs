using Buyer.Domain.Dtos;
using MediatR;

namespace Buyer.Application.Features.Queries.GetSilaLiveInventory
{
    public class GetSilaLiveInventoryQuery : IRequest<List<SilaLiveInventoryRowDto>>
    {
        public Guid OrganizationId { get; set; }
        public Guid UserId { get; set; }
        public Guid RoleId { get; set; }
        public string? Search { get; set; }
        public Guid? LocationId { get; set; }
        /// <summary>Optional health filter when LocationId is set: LOW | OUT | EXCESS | NEGATIVE | HEALTHY | IN_STOCK.</summary>
        public string? Health { get; set; }
        /// <summary>Optional class filter: BEVERAGE | FOOD | MINIBAR | TOBACCO | GENERAL.</summary>
        public string? ProductClass { get; set; }
        /// <summary>Without a location and without a search, list every material holding stock in the caller's locations.</summary>
        public bool AllLocations { get; set; }
        /// <summary>With a location, also list the materials held only at other transferable locations (with their stock there).</summary>
        public bool IncludeOthers { get; set; }
        /// <summary>Without a single location: narrow the caller's locations to these stores and outlets (hierarchy picker).</summary>
        public List<Guid>? LocationIds { get; set; }
        /// <summary>Without a single location: narrow the caller's locations to these whole properties, added to LocationIds.</summary>
        public List<Guid>? PropertyIds { get; set; }
        public int Index { get; set; }
        public int Limit { get; set; }
    }
}
