using Microsoft.Extensions.Caching.Memory;
using PrismaApi.Application.Exceptions;
using PrismaApi.Application.Interfaces.Repositories;
using PrismaApi.Application.Interfaces.Services;
using PrismaApi.Application.Mapping;
using PrismaApi.Domain.Dtos;
using PrismaApi.Domain.Entities;
using PrismaApi.Domain.Extensions;
using PrismaApi.Infrastructure.Caching;
using System.Linq.Expressions;

namespace PrismaApi.Application.Services;

public class ObjectiveEdgeService : IObjectiveEdgeService
{
    private readonly IObjectiveEdgeRepository _objectiveEdgeRepository;
    private readonly IObjectiveRepository _objectiveRepository;
    private readonly IMemoryCache _cache;

    public ObjectiveEdgeService(IObjectiveEdgeRepository objectiveEdgeRepository, IObjectiveRepository objectiveRepository, IMemoryCache cache)
    {
        _objectiveEdgeRepository = objectiveEdgeRepository;
        _objectiveRepository = objectiveRepository;
        _cache = cache;
    }

    public async Task<List<ObjectiveEdgeOutgoingDto>> CreateAsync(List<ObjectiveEdgeIncomingDto> dtos, UserOutgoingDto user, CancellationToken ct = default)
    {
        var objectiveIds = dtos.SelectMany(dto => new[] { dto.ParentObjectiveId, dto.ChildObjectiveId }).Distinct().ToList();
        var objectives = (await _objectiveRepository.GetByIdsAsync(objectiveIds, withTracking: false, filterPredicate: ObjectiveUserFilter(user), ct: ct))
            .ToDictionary(objective => objective.Id);

        foreach (var dto in dtos)
        {
            if (!objectives.TryGetValue(dto.ParentObjectiveId, out var parent) || !objectives.TryGetValue(dto.ChildObjectiveId, out var child))
                throw new NotFoundException("Objective not found. Either it does not exist or the user does not have permission to link it.");

            if (parent.ProjectId != child.ProjectId)
                throw new ArgumentException("Only objectives in the same project can be linked.");

            if (!parent.Type.CanBeSupportedBy(child.Type))
                throw new ArgumentException($"A {parent.Type} objective cannot be supported by a {child.Type} objective. Only neighbouring levels can be linked.");

            dto.ProjectId = parent.ProjectId;
        }

        var entities = dtos.ToEntities();
        await _objectiveEdgeRepository.AddRangeAsync(entities, ct);
        return entities.ToOutgoingDtos();
    }

    public async Task DeleteAsync(List<Guid> ids, UserOutgoingDto user, CancellationToken ct = default)
    {
        await _objectiveEdgeRepository.DeleteByIdsAsync(ids, filterPredicate: UserFilter(user), ct: ct);
    }

    public async Task<List<ObjectiveEdgeOutgoingDto>> GetAsync(List<Guid> ids, UserOutgoingDto user, CancellationToken ct = default)
    {
        var entities = await _objectiveEdgeRepository.GetByIdsAsync(ids, withTracking: false, filterPredicate: UserFilter(user), ct: ct);
        return entities.ToOutgoingDtos();
    }

    public async Task<List<ObjectiveEdgeOutgoingDto>> GetByProjectAsync(Guid projectId, UserOutgoingDto user, CancellationToken ct = default)
    {
        var entities = await _objectiveEdgeRepository.GetAllAsync(withTracking: false, filterPredicate: ProjectAndUserFilter(projectId, user), ct: ct);
        return entities.ToOutgoingDtos();
    }

    public async Task<List<ObjectiveEdgeOutgoingDto>> GetAllAsync(UserOutgoingDto user, CancellationToken ct = default)
    {
        return await _cache.GetProjectScopedAsync(
            user,
            loadMissingAsync: async (projectIds, ct) => (
                await _objectiveEdgeRepository.GetAllAsync(
                    withTracking: false,
                    filterPredicate: ProjectFilter(projectIds),
                    ct: ct
                )
            ).ToOutgoingDtos(),
            getProjectId: dto => dto.ProjectId,
            getCacheKey: CacheKeys.GetObjectiveEdgesInProjectKey,
            cacheDuration: CacheConstants.DefaultMediumQueryCacheInTimeSpan,
            ct: ct);
    }

    private static Expression<Func<ObjectiveEdge, bool>> UserFilter(UserOutgoingDto user)
        => e => e.Project!.ProjectRoles.Any(p => p.UserId == user.Id);
    private static Expression<Func<ObjectiveEdge, bool>> ProjectAndUserFilter(Guid projectId, UserOutgoingDto user)
        => e => e.ProjectId == projectId && e.Project!.ProjectRoles.Any(p => p.UserId == user.Id);
    private static Expression<Func<ObjectiveEdge, bool>> ProjectFilter(HashSet<Guid> projectIds)
        => e => projectIds.Contains(e.ProjectId);
    private static Expression<Func<Objective, bool>> ObjectiveUserFilter(UserOutgoingDto user)
        => e => e.Project!.ProjectRoles.Any(p => p.UserId == user.Id);
}
