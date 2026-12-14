using PrismaApi.Application.Interfaces.Repositories;
using PrismaApi.Domain.Entities;
using PrismaApi.Infrastructure.Context;

namespace PrismaApi.Application.Repositories;

public class ObjectiveEdgeRepository : BaseRepository<ObjectiveEdge, Guid>, IObjectiveEdgeRepository
{
    public ObjectiveEdgeRepository(AppDbContext dbContext) : base(dbContext)
    {
    }
}
