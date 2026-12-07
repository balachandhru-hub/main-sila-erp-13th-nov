using Buyer.Domain.Entities;
using Buyer.Infrastructure.Contracts.IRepository;
using Buyer.Infrastructure.DbContext;

namespace Buyer.Infrastructure.Repository
{
    public class ApprovedIngredientSubstitutionRepository : RepositoryBase<ApprovedIngredientSubstitution>, IApprovedIngredientSubstitutionRepository
    {
        public ApprovedIngredientSubstitutionRepository(RepositoryContext context) : base(context)
        {
        }
    }
}
