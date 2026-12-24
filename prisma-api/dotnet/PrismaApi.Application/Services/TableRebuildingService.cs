using Microsoft.EntityFrameworkCore;
using PrismaApi.Application.Interfaces.Services;
using PrismaApi.Domain.Constants;
using PrismaApi.Domain.Entities;
using PrismaApi.Domain.Extensions;
using PrismaApi.Domain.Utilities;
using PrismaApi.Infrastructure.Context;

namespace PrismaApi.Application.Services;

public class TableRebuildingService : ITableRebuildingService
{
    private const int MaxTableEntryCount = 500;
    protected readonly AppDbContext DbContext;

    public TableRebuildingService(AppDbContext dbContext)
    {
        DbContext = dbContext;
    }

    public async Task RebuildTablesAsync(CancellationToken ct = default)
    {
        var restrictionTableIds = DbContext.DiscreteTableSessionInfo.AffectedRestrictionTables.ToHashSet();
        if (restrictionTableIds.Count != 0 && !DbContext.IsDiscreteTableEventDisabled)
        {
            await RebuildRestrictionTablesFromIds(restrictionTableIds, ct);
        }

        await DbContext.SaveChangesAsync(ct);
        DbContext.DiscreteTableSessionInfo.Clear();
    }

    public Task RebuildIssuesFromIssueIds(ICollection<Guid> issueIds, CancellationToken ct = default) =>
        Task.CompletedTask;

    public Task RemoveExcessDiscreteProbabilities(Guid uncertaintyId, CancellationToken ct = default) =>
        Task.CompletedTask;

    public Task RemoveExcessDiscreteProbabilities(CancellationToken ct = default) =>
        Task.CompletedTask;

    public Task RemoveExcessDiscreteUtilities(Guid utilityId, CancellationToken ct = default) =>
        Task.CompletedTask;

    public Task RemoveExcessDiscreteUtilities(CancellationToken ct = default) =>
        Task.CompletedTask;

    private async Task RebuildRestrictionTablesFromIds(HashSet<Guid> restrictionTableIds, CancellationToken ct)
    {
        var restrictionTables = DbContext.RestrictionTables
            .AsSplitQuery()
            .Where(table => restrictionTableIds.Contains(table.Id))
            .Include(table => table.RestrictionEntries)
            .Include(table => table.Edge)
                .ThenInclude(edge => edge!.HeadNode)
                    .ThenInclude(node => node!.Issue)
                        .ThenInclude(issue => issue!.Uncertainty)
                            .ThenInclude(uncertainty => uncertainty!.Outcomes)
            .Include(table => table.Edge)
                .ThenInclude(edge => edge!.HeadNode)
                    .ThenInclude(node => node!.Issue)
                        .ThenInclude(issue => issue!.Decision)
                            .ThenInclude(decision => decision!.Options)
            .Include(table => table.Edge)
                .ThenInclude(edge => edge!.TailNode)
                    .ThenInclude(node => node!.Issue)
                        .ThenInclude(issue => issue!.Uncertainty)
                            .ThenInclude(uncertainty => uncertainty!.Outcomes)
            .Include(table => table.Edge)
                .ThenInclude(edge => edge!.TailNode)
                    .ThenInclude(node => node!.Issue)
                        .ThenInclude(issue => issue!.Decision)
                            .ThenInclude(decision => decision!.Options)
            .AsAsyncEnumerable();

        await foreach (var restrictionTable in restrictionTables.WithCancellation(ct))
        {
            await RebuildRestrictionTable(restrictionTable, ct);
        }
    }

    private async Task RebuildRestrictionTable(RestrictionTable restrictionTable, CancellationToken ct)
    {
        var parentIssue = restrictionTable.Edge!.TailNode!.Issue!;
        var childIssue = restrictionTable.Edge.HeadNode!.Issue!;
        var isParentUncertainty =
            IsIssueType(parentIssue.Type, IssueType.Uncertainty) && parentIssue.Uncertainty is not null;
        var isChildUncertainty =
            IsIssueType(childIssue.Type, IssueType.Uncertainty) && childIssue.Uncertainty is not null;

        if (!IsBoundaryInScope(parentIssue.Boundary) ||
            !IsBoundaryInScope(childIssue.Boundary) ||
            !IsIssueConfiguredInInfluenceDiagram(parentIssue) ||
            !IsIssueConfiguredInInfluenceDiagram(childIssue))
        {
            DbContext.RestrictionTables.Remove(restrictionTable);
            return;
        }

        var entries = restrictionTable.RestrictionEntries.ToList();
        var existingCombinations = entries
            .Select(entry => (
                ParentId: entry.ParentOutcomeId ?? entry.ParentOptionId,
                ChildId: entry.ChildOutcomeId ?? entry.ChildOptionId))
            .ToList();
        var parentIds = isParentUncertainty
            ? parentIssue.Uncertainty!.Outcomes.Select(outcome => (Guid?)outcome.Id)
            : parentIssue.Decision!.Options.Select(option => (Guid?)option.Id);
        var childIds = isChildUncertainty
            ? childIssue.Uncertainty!.Outcomes.Select(outcome => (Guid?)outcome.Id)
            : childIssue.Decision!.Options.Select(option => (Guid?)option.Id);

        if (WouldExceedTableEntryLimit(parentIds.Count(), childIds.Count()))
        {
            DbContext.RestrictionEntries.RemoveRange(entries);
            return;
        }

        var validCombinations = (
            from parentId in parentIds
            from childId in childIds
            select (ParentId: parentId, ChildId: childId)).ToList();
        var combinationsToRemove = existingCombinations.Except(validCombinations).ToHashSet();
        DbContext.RestrictionEntries.RemoveRange(entries.Where(entry =>
            combinationsToRemove.Contains((
                entry.ParentOutcomeId ?? entry.ParentOptionId,
                entry.ChildOutcomeId ?? entry.ChildOptionId))));

        foreach (var combination in validCombinations.Except(existingCombinations))
        {
            if (combination.ParentId is null || combination.ChildId is null)
            {
                continue;
            }

            await DbContext.RestrictionEntries.AddAsync(new RestrictionEntry
            {
                Id = GetDeterministicIdRestrictionEntry(
                    restrictionTable.Id,
                    combination.ParentId.Value,
                    combination.ChildId.Value),
                RestrictionTableId = restrictionTable.Id,
                ProjectId = restrictionTable.ProjectId,
                ParentOutcomeId = isParentUncertainty ? combination.ParentId : null,
                ParentOptionId = isParentUncertainty ? null : combination.ParentId,
                ChildOutcomeId = isChildUncertainty ? combination.ChildId : null,
                ChildOptionId = isChildUncertainty ? null : combination.ChildId,
            }, ct);
        }
    }

    private static Guid GetDeterministicIdRestrictionEntry(
        Guid restrictionTableId,
        Guid parentId,
        Guid childId) =>
        $"{restrictionTableId}|ParentId:{parentId}|ChildId:{childId}".GenerateDeterministicGuid();

    private static bool WouldExceedTableEntryLimit(params int[] dimensions)
    {
        var count = dimensions.Aggregate(
            1L,
            (entryCount, dimension) => Math.Min(MaxTableEntryCount + 1L, entryCount * dimension));
        return count > MaxTableEntryCount;
    }

    private static bool IsBoundaryInScope(string? boundary)
    {
        var normalized = Normalize(boundary);
        return normalized == Normalize(Boundary.In.ToString()) ||
               normalized == Normalize(Boundary.On.ToString());
    }

    private static bool IsIssueType(string? value, IssueType type) =>
        Normalize(value) == Normalize(type.ToString());

    private static bool IsDecisionFocus(string? value) =>
        Normalize(value) == Normalize(DecisionHierarchy.Focus.ToString());

    private static bool IsIssueConfiguredInInfluenceDiagram(Issue issue)
    {
        if (IsIssueType(issue.Type, IssueType.Uncertainty) && issue.Uncertainty is not null)
        {
            return issue.Uncertainty.IsKey;
        }

        return IsIssueType(issue.Type, IssueType.Decision) &&
               issue.Decision is not null &&
               IsDecisionFocus(issue.Decision.Type);
    }

    private static string Normalize(string? value) =>
        (value ?? string.Empty).Trim().ToLowerInvariant();
}
