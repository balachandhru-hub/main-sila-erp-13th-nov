using Buyer.Domain.Entities;
using Buyer.Infrastructure.Contracts.IRepository;
using Buyer.Infrastructure.DbContext;

namespace Buyer.Infrastructure.Repository
{
    public class IngredientSwapRecordRepository : RepositoryBase<IngredientSwapRecord>, IIngredientSwapRecordRepository
    {
        public IngredientSwapRecordRepository(RepositoryContext context) : base(context)
        {
        }
    }
}
