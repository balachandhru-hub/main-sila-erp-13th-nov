using Buyer.Domain.Dtos;
using MediatR;

namespace Buyer.Application.Features.Queries.GetSilaRecipes
{
    public class GetSilaRecipesQuery : IRequest<SilaRecipePageDto>
    {
        public Guid OrganizationId { get; set; }
        public Guid UserId { get; set; }
        public Guid RoleId { get; set; }
        public string? Status { get; set; }
        public string? ItemMode { get; set; }
        /// <summary>FOOD | BEVERAGE | MINIBAR | TOBACCO</summary>
        public string? ProductClass { get; set; }
        /// <summary>Recipe code, name or POS code.</summary>
        public string? Search { get; set; }
        public Guid? FamilyId { get; set; }
        public Guid? CategoryId { get; set; }
        /// <summary>Recipes assigned to at least one location under this property.</summary>
        public Guid? PropertyId { get; set; }
        /// <summary>Recipes assigned to a location linked to this commercial outlet (or the outlet location itself).</summary>
        public Guid? OutletId { get; set; }
        /// <summary>Recipes assigned to this kitchen / outlet location id.</summary>
        public Guid? LocationId { get; set; }
        /// <summary>True: only recipes with an approved version that sells (e.g. sub-recipes for a batch).</summary>
        public bool? Active { get; set; }
        public int Index { get; set; }
        public int Limit { get; set; } = 50;
    }
}
