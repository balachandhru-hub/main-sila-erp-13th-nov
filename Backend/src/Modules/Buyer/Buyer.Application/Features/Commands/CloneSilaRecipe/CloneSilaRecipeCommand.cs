using Buyer.Domain.Dtos;
using MediatR;

namespace Buyer.Application.Features.Commands.CloneSilaRecipe
{
    public class CloneSilaRecipeCommand : IRequest<Guid>
    {
        public Guid OrganizationId { get; set; }
        public Guid UserId { get; set; }
        public Guid RoleId { get; set; }
        public Guid RecipeId { get; set; }
        /// <summary>CLONE | COPY</summary>
        public string Mode { get; set; } = "CLONE";
        public SilaRecipeCloneDto Request { get; set; } = new();
    }
}
