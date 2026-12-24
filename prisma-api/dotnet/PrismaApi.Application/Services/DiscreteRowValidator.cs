using Microsoft.EntityFrameworkCore;
using PrismaApi.Domain.Constants;
using PrismaApi.Domain.Dtos;
using PrismaApi.Infrastructure.Context;

namespace PrismaApi.Application.Services;

internal sealed class DiscreteRowValidator(AppDbContext dbContext)
{
    public async Task ValidateProbabilityAsync(
        DiscreteProbabilityDto dto,
        UserOutgoingDto user,
        CancellationToken ct)
    {
        var owner = await dbContext.Uncertainties
            .AsNoTracking()
            .Where(uncertainty =>
                uncertainty.Id == dto.UncertaintyId &&
                uncertainty.ProjectId == dto.ProjectId &&
                uncertainty.Issue!.Project!.ProjectRoles.Any(role => role.UserId == user.Id))
            .Select(uncertainty => new
            {
                uncertainty.IssueId,
                OutcomeIds = uncertainty.Outcomes.Select(outcome => outcome.Id).ToList()
            })
            .SingleOrDefaultAsync(ct)
            ?? throw new InvalidOperationException("The probability row owner was not found or is not editable.");

        if (dto.Values.Count == 0)
        {
            throw new InvalidOperationException("A sparse probability row must contain at least one explicit value.");
        }

        if (dto.Values.Keys.Except(owner.OutcomeIds).Any())
        {
            throw new InvalidOperationException("The probability row contains an Outcome outside its Uncertainty.");
        }

        if (dto.Values.Values.Any(value => !double.IsFinite(value) || value is < 0 or > 1))
        {
            throw new InvalidOperationException("Probability values must be finite and between 0 and 1.");
        }

        if (Math.Abs(dto.Values.Values.Sum() - 1) > 1e-9)
        {
            throw new InvalidOperationException(
                "A complete probability row must sum to 1 when missing Outcomes are treated as zero.");
        }

        await ValidateParentsAsync(
            owner.IssueId,
            dto.ParentOutcomeIds,
            dto.ParentOptionIds,
            ct);
    }

    public async Task ValidateUtilityAsync(
        DiscreteUtilityDto dto,
        UserOutgoingDto user,
        CancellationToken ct)
    {
        var issueId = await dbContext.Utilities
            .AsNoTracking()
            .Where(utility =>
                utility.Id == dto.UtilityId &&
                utility.ProjectId == dto.ProjectId &&
                utility.Issue!.Project!.ProjectRoles.Any(role => role.UserId == user.Id))
            .Select(utility => (Guid?)utility.IssueId)
            .SingleOrDefaultAsync(ct)
            ?? throw new InvalidOperationException("The utility row owner was not found or is not editable.");

        if (dto.Values.Count == 0)
        {
            throw new InvalidOperationException("A sparse utility row must contain at least one explicit value.");
        }

        if (dto.Values.Keys.Any(id => id != DomainConstants.DefaultValueMetricId))
        {
            throw new InvalidOperationException("The utility row contains an unsupported Value Metric.");
        }

        if (dto.Values.Values.Any(value => !double.IsFinite(value)))
        {
            throw new InvalidOperationException("Utility values must be finite.");
        }

        await ValidateParentsAsync(issueId, dto.ParentOutcomeIds, dto.ParentOptionIds, ct);
    }

    private async Task ValidateParentsAsync(
        Guid childIssueId,
        IReadOnlyCollection<Guid> parentOutcomeIds,
        IReadOnlyCollection<Guid> parentOptionIds,
        CancellationToken ct)
    {
        if (parentOutcomeIds.Count != parentOutcomeIds.Distinct().Count() ||
            parentOptionIds.Count != parentOptionIds.Distinct().Count())
        {
            throw new InvalidOperationException("A conditional row cannot contain duplicate parent States.");
        }

        var parentIssues = await dbContext.Edges
            .AsNoTracking()
            .Where(edge => edge.HeadNode!.IssueId == childIssueId)
            .Select(edge => edge.TailNode!.Issue!)
            .Distinct()
            .Include(issue => issue.Uncertainty!)
                .ThenInclude(uncertainty => uncertainty.Outcomes)
            .Include(issue => issue.Decision!)
                .ThenInclude(decision => decision.Options)
            .ToListAsync(ct);

        var expectedStateGroups = parentIssues
            .Select(issue =>
            {
                if (issue.Uncertainty?.IsKey == true)
                {
                    return issue.Uncertainty.Outcomes.Select(outcome => outcome.Id).ToHashSet();
                }

                if (issue.Decision?.Type.Equals(
                    DecisionHierarchy.Focus.ToString(),
                    StringComparison.OrdinalIgnoreCase) == true)
                {
                    return issue.Decision.Options.Select(option => option.Id).ToHashSet();
                }

                return [];
            })
            .Where(group => group.Count != 0)
            .ToList();
        var submittedStateIds = parentOutcomeIds.Concat(parentOptionIds).ToList();

        if (submittedStateIds.Count != expectedStateGroups.Count ||
            expectedStateGroups.Any(group => submittedStateIds.Count(group.Contains) != 1) ||
            submittedStateIds.Any(id => expectedStateGroups.All(group => !group.Contains(id))))
        {
            throw new InvalidOperationException(
                "A conditional row must contain exactly one current State from each parent Issue.");
        }
    }
}
