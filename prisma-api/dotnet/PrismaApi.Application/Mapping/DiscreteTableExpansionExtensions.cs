using PrismaApi.Domain.Constants;
using PrismaApi.Domain.Dtos;
using PrismaApi.Domain.Utilities;

namespace PrismaApi.Application.Mapping;

public static class DiscreteTableExpansionExtensions
{
    private const int MaxExpandedCellCount = 10_000;

    public static List<DiscreteProbabilityCellDto> ExpandProbabilityRows(
        this IEnumerable<DiscreteProbabilityDto> rows,
        IReadOnlyCollection<IssueOutgoingDto> issues,
        IReadOnlyCollection<EdgeOutgoingDto> edges)
    {
        var rowsByUncertainty = rows.GroupBy(row => row.UncertaintyId)
            .ToDictionary(group => group.Key, group => group.ToList());
        var result = new List<DiscreteProbabilityCellDto>();

        foreach (var issue in issues.Where(issue => issue.Uncertainty is not null))
        {
            var uncertainty = issue.Uncertainty!;
            var combinations = BuildParentCombinations(issue.Id, issues, edges);
            EnsureExpansionSize(issue.Id, combinations.Count, uncertainty.Outcomes.Count);
            var sparseRows = rowsByUncertainty.GetValueOrDefault(uncertainty.Id) ?? [];
            var sparseByCoordinates = sparseRows.ToDictionary(CoordinateKey);

            foreach (var combination in combinations)
            {
                var parentOutcomeIds = combination.Where(state => state.IsOutcome).Select(state => state.Id).Order().ToList();
                var parentOptionIds = combination.Where(state => !state.IsOutcome).Select(state => state.Id).Order().ToList();
                var sparseRow = FindMatchingRow(
                    sparseRows,
                    sparseByCoordinates,
                    parentOutcomeIds,
                    parentOptionIds,
                    row => row.ParentOutcomeIds,
                    row => row.ParentOptionIds);

                foreach (var outcome in uncertainty.Outcomes)
                {
                    result.Add(new DiscreteProbabilityCellDto
                    {
                        Id = IdGenerationUtils.GetDeterministicIdProbability(
                            issue.Id,
                            outcome.Id,
                            parentOutcomeIds,
                            parentOptionIds),
                        OutcomeId = outcome.Id,
                        UncertaintyId = uncertainty.Id,
                        ProjectId = issue.ProjectId,
                        Probability = sparseRow?.Values.GetValueOrDefault(outcome.Id) ?? 0,
                        ParentOutcomeIds = [.. parentOutcomeIds],
                        ParentOptionIds = [.. parentOptionIds]
                    });
                }
            }
        }

        return result;
    }

    public static List<DiscreteUtilityCellDto> ExpandUtilityRows(
        this IEnumerable<DiscreteUtilityDto> rows,
        IReadOnlyCollection<IssueOutgoingDto> issues,
        IReadOnlyCollection<EdgeOutgoingDto> edges)
    {
        var rowsByUtility = rows.GroupBy(row => row.UtilityId)
            .ToDictionary(group => group.Key, group => group.ToList());
        var result = new List<DiscreteUtilityCellDto>();

        foreach (var issue in issues.Where(issue => issue.Utility is not null))
        {
            var utility = issue.Utility!;
            var combinations = BuildParentCombinations(issue.Id, issues, edges);
            EnsureExpansionSize(issue.Id, combinations.Count, 1);
            var sparseRows = rowsByUtility.GetValueOrDefault(utility.Id) ?? [];
            var sparseByCoordinates = sparseRows.ToDictionary(CoordinateKey);

            foreach (var combination in combinations)
            {
                var parentOutcomeIds = combination.Where(state => state.IsOutcome).Select(state => state.Id).Order().ToList();
                var parentOptionIds = combination.Where(state => !state.IsOutcome).Select(state => state.Id).Order().ToList();
                var sparseRow = FindMatchingRow(
                    sparseRows,
                    sparseByCoordinates,
                    parentOutcomeIds,
                    parentOptionIds,
                    row => row.ParentOutcomeIds,
                    row => row.ParentOptionIds);

                result.Add(new DiscreteUtilityCellDto
                {
                    Id = IdGenerationUtils.GetDeterministicIdUtility(
                        issue.Id,
                        DomainConstants.DefaultValueMetricId,
                        parentOutcomeIds,
                        parentOptionIds),
                    ValueMetricId = DomainConstants.DefaultValueMetricId,
                    UtilityId = utility.Id,
                    ProjectId = issue.ProjectId,
                    UtilityValue = sparseRow?.Values.GetValueOrDefault(DomainConstants.DefaultValueMetricId) ?? 0,
                    ParentOutcomeIds = parentOutcomeIds,
                    ParentOptionIds = parentOptionIds
                });
            }
        }

        return result;
    }

    private static List<List<ParentState>> BuildParentCombinations(
        Guid issueId,
        IReadOnlyCollection<IssueOutgoingDto> issues,
        IReadOnlyCollection<EdgeOutgoingDto> edges)
    {
        var issuesById = issues.ToDictionary(issue => issue.Id);
        var dimensions = edges
            .Where(edge => edge.HeadIssueId == issueId)
            .Select(edge => issuesById.GetValueOrDefault(edge.TailIssueId))
            .Where(parent => parent is not null)
            .DistinctBy(parent => parent!.Id)
            .Select(parent =>
            {
                if (parent!.Uncertainty?.IsKey == true)
                {
                    return parent.Uncertainty.Outcomes
                        .Select(outcome => new ParentState(outcome.Id, true))
                        .ToList();
                }

                if (parent.Decision?.Type.Equals(
                    DecisionHierarchy.Focus.ToString(),
                    StringComparison.OrdinalIgnoreCase) == true)
                {
                    return parent.Decision.Options
                        .Select(option => new ParentState(option.Id, false))
                        .ToList();
                }

                return [];
            })
            .Where(dimension => dimension.Count != 0)
            .ToList();

        var combinations = new List<List<ParentState>> { new() };
        foreach (var dimension in dimensions)
        {
            combinations = combinations
                .SelectMany(existing => dimension.Select(state => existing.Append(state).ToList()))
                .ToList();
        }

        return combinations;
    }

    private static string CoordinateKey(DiscreteProbabilityDto row) =>
        CoordinateKey(row.ParentOutcomeIds, row.ParentOptionIds);

    private static string CoordinateKey(DiscreteUtilityDto row) =>
        CoordinateKey(row.ParentOutcomeIds, row.ParentOptionIds);

    private static string CoordinateKey(
        IEnumerable<Guid> parentOutcomeIds,
        IEnumerable<Guid> parentOptionIds) =>
        $"{string.Join(',', parentOutcomeIds.Order())}|{string.Join(',', parentOptionIds.Order())}";

    private static TRow? FindMatchingRow<TRow>(
        IReadOnlyCollection<TRow> rows,
        IReadOnlyDictionary<string, TRow> rowsByCoordinates,
        IReadOnlyCollection<Guid> parentOutcomeIds,
        IReadOnlyCollection<Guid> parentOptionIds,
        Func<TRow, IReadOnlyCollection<Guid>> getParentOutcomeIds,
        Func<TRow, IReadOnlyCollection<Guid>> getParentOptionIds)
        where TRow : class
    {
        if (rowsByCoordinates.TryGetValue(
                CoordinateKey(parentOutcomeIds, parentOptionIds),
                out var exactMatch))
        {
            return exactMatch;
        }

        var outcomeIds = parentOutcomeIds.ToHashSet();
        var optionIds = parentOptionIds.ToHashSet();
        var candidates = rows
            .Where(row =>
                getParentOutcomeIds(row).All(outcomeIds.Contains) &&
                getParentOptionIds(row).All(optionIds.Contains))
            .OrderByDescending(row =>
                getParentOutcomeIds(row).Count + getParentOptionIds(row).Count)
            .ToList();

        if (candidates.Count == 0)
            return null;

        var mostSpecificCoordinateCount =
            getParentOutcomeIds(candidates[0]).Count + getParentOptionIds(candidates[0]).Count;
        return candidates.Count(row =>
                   getParentOutcomeIds(row).Count + getParentOptionIds(row).Count ==
                   mostSpecificCoordinateCount) == 1
            ? candidates[0]
            : null;
    }

    private static void EnsureExpansionSize(Guid issueId, int rowCount, int columnCount)
    {
        if ((long)rowCount * columnCount > MaxExpandedCellCount)
        {
            throw new InvalidOperationException(
                $"Discrete table for issue '{issueId}' would expand beyond {MaxExpandedCellCount} cells.");
        }
    }

    private sealed record ParentState(Guid Id, bool IsOutcome);
}
