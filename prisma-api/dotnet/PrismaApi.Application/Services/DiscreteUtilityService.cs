using Microsoft.Extensions.Caching.Memory;
using Microsoft.EntityFrameworkCore;
using PrismaApi.Application.Interfaces.Repositories;
using PrismaApi.Application.Interfaces.Services;
using PrismaApi.Application.Mapping;
using PrismaApi.Domain.Dtos;
using PrismaApi.Domain.Entities;
using PrismaApi.Infrastructure.Caching;
using PrismaApi.Infrastructure.Context;
using PrismaApi.Domain.Utilities;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Linq.Expressions;
using System.Threading.Tasks;

namespace PrismaApi.Application.Services;

public class DiscreteUtilityService : IDiscreteUtilityService
{
    private readonly IDiscreteUtilityRepository _discreteUtilityRepository;
    private readonly IMemoryCache _cache;
    private readonly AppDbContext _dbContext;
    private readonly DiscreteRowValidator _validator;

    public DiscreteUtilityService(
        IDiscreteUtilityRepository discreteUtilityRepository,
        IMemoryCache cache,
        AppDbContext dbContext)
    {
        _discreteUtilityRepository = discreteUtilityRepository;
        _cache = cache;
        _dbContext = dbContext;
        _validator = new DiscreteRowValidator(dbContext);
    }

    public Task<List<DiscreteUtilityDto>> CreateAsync(
        List<DiscreteUtilityDto> dtos,
        UserOutgoingDto user,
        CancellationToken ct = default) =>
        UpsertAsync(dtos, user, ct);

    public Task<List<DiscreteUtilityDto>> UpdateAsync(
        List<DiscreteUtilityDto> dtos,
        UserOutgoingDto userDto,
        CancellationToken ct = default) =>
        UpsertAsync(dtos, userDto, ct);

    public async Task DeleteAsync(List<Guid> ids, UserOutgoingDto user, CancellationToken ct = default)
    {
        await _discreteUtilityRepository.DeleteByIdsAsync(ids, filterPredicate: UserFilter(user), ct: ct);
    }

    public async Task<List<DiscreteUtilityDto>> GetAsync(List<Guid> ids, UserOutgoingDto user, CancellationToken ct = default)
    {
        var entities = await _discreteUtilityRepository.GetByIdsAsync(ids, withTracking: false, filterPredicate: UserFilter(user), ct: ct);
        return entities.ToDtos();
    }

    public async Task<List<DiscreteUtilityDto>> GetAllAsync(UserOutgoingDto user, CancellationToken ct = default)
    {
        return await _cache.GetProjectScopedAsync(
            user,
            loadMissingAsync: async (projectIds, ct) => (
                await _discreteUtilityRepository.GetAllAsync(
                    withTracking: false,
                    filterPredicate: ProjectFilter(projectIds),
                    ct: ct
                )
            ).ToDtos(),
            getProjectId: dto => dto.ProjectId,
            getCacheKey: CacheKeys.GetDiscreteUtilitiesInProjectKey,
            cacheDuration: CacheConstants.DefaultMediumQueryCacheInTimeSpan,
            ct: ct);
    }

    private static Expression<Func<DiscreteUtility, bool>> UserFilter(UserOutgoingDto user)
        => e => e.Utility!.Issue!.Project!.ProjectRoles.Any(p => p.UserId == user.Id);

    private static Expression<Func<DiscreteUtility, bool>> ProjectFilter(HashSet<Guid> projectIds)
        => e => projectIds.Contains(e.ProjectId);

    private async Task<List<DiscreteUtilityDto>> UpsertAsync(
        IEnumerable<DiscreteUtilityDto> dtos,
        UserOutgoingDto user,
        CancellationToken ct)
    {
        var entities = new List<DiscreteUtility>();
        foreach (var dto in dtos)
        {
            await _validator.ValidateUtilityAsync(dto, user, ct);
            dto.ParentOutcomeIds = dto.ParentOutcomeIds.Distinct().Order().ToList();
            dto.ParentOptionIds = dto.ParentOptionIds.Distinct().Order().ToList();
            dto.Id = IdGenerationUtils.GetDeterministicIdDiscreteRow(
                dto.UtilityId,
                dto.ParentOutcomeIds,
                dto.ParentOptionIds);
            entities.Add(dto.ToEntity());
        }

        var ids = entities.Select(entity => entity.Id).ToList();
        var existingById = await _dbContext.DiscreteUtilities
            .Where(entity => ids.Contains(entity.Id))
            .ToDictionaryAsync(entity => entity.Id, ct);
        foreach (var entity in entities)
        {
            if (existingById.TryGetValue(entity.Id, out var existing))
            {
                existing.Data = entity.Data;
            }
            else
            {
                await _dbContext.DiscreteUtilities.AddAsync(entity, ct);
            }
        }

        await _dbContext.SaveChangesAsync(ct);
        return entities.ToDtos();
    }
}
