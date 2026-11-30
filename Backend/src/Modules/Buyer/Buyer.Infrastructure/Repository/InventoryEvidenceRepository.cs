using Buyer.Domain.Entities;
using Buyer.Infrastructure.Contracts.IRepository;
using Buyer.Infrastructure.DbContext;

namespace Buyer.Infrastructure.Repository
{
    public class InventoryEvidenceRepository : RepositoryBase<InventoryEvidence>, IInventoryEvidenceRepository
    {
        public InventoryEvidenceRepository(RepositoryContext repositoryContext) : base(repositoryContext)
        {
        }
    }
}
