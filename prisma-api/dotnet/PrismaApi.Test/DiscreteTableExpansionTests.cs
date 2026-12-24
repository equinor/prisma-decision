using PrismaApi.Application.Mapping;
using PrismaApi.Domain.Dtos;

namespace PrismaApi.Test;

public class DiscreteTableExpansionTests
{
    [Fact]
    public void ExpandProbabilityRows_BroadcastsAnUnconditionalRowAcrossANewParentDimension()
    {
        var fixture = CreateProbabilityFixture();
        var row = new DiscreteProbabilityDto
        {
            ProjectId = fixture.ProjectId,
            UncertaintyId = fixture.UncertaintyId,
            Values =
            {
                [fixture.OutcomeIds[0]] = 0.25,
                [fixture.OutcomeIds[1]] = 0.75
            }
        };

        var cells = new[] { row }.ExpandProbabilityRows(fixture.Issues, [fixture.Edge]);

        Assert.Equal(4, cells.Count);
        Assert.All(
            cells.Where(cell => cell.OutcomeId == fixture.OutcomeIds[0]),
            cell => Assert.Equal(0.25, cell.Probability));
        Assert.All(
            cells.Where(cell => cell.OutcomeId == fixture.OutcomeIds[1]),
            cell => Assert.Equal(0.75, cell.Probability));
    }

    [Fact]
    public void ExpandProbabilityRows_DoesNotChooseBetweenRowsAfterAParentDimensionIsRemoved()
    {
        var fixture = CreateProbabilityFixture();
        var rows = fixture.OptionIds.Select((optionId, index) => new DiscreteProbabilityDto
        {
            ProjectId = fixture.ProjectId,
            UncertaintyId = fixture.UncertaintyId,
            ParentOptionIds = [optionId],
            Values =
            {
                [fixture.OutcomeIds[0]] = index,
                [fixture.OutcomeIds[1]] = 1 - index
            }
        });

        var cells = rows.ExpandProbabilityRows(fixture.Issues, []);

        Assert.Equal(2, cells.Count);
        Assert.All(cells, cell => Assert.Equal(0, cell.Probability));
    }

    private static ProbabilityFixture CreateProbabilityFixture()
    {
        var projectId = Guid.NewGuid();
        var parentIssueId = Guid.NewGuid();
        var targetIssueId = Guid.NewGuid();
        var decisionId = Guid.NewGuid();
        var uncertaintyId = Guid.NewGuid();
        var optionIds = new[] { Guid.NewGuid(), Guid.NewGuid() };
        var outcomeIds = new[] { Guid.NewGuid(), Guid.NewGuid() };
        var issues = new[]
        {
            new IssueOutgoingDto
            {
                Id = parentIssueId,
                ProjectId = projectId,
                Decision = new DecisionOutgoingDto
                {
                    Id = decisionId,
                    IssueId = parentIssueId,
                    ProjectId = projectId,
                    Type = "Focus",
                    Options = optionIds.Select(id => new OptionOutgoingDto
                    {
                        Id = id,
                        DecisionId = decisionId,
                        ProjectId = projectId
                    }).ToList()
                }
            },
            new IssueOutgoingDto
            {
                Id = targetIssueId,
                ProjectId = projectId,
                Uncertainty = new UncertaintyOutgoingDto
                {
                    Id = uncertaintyId,
                    IssueId = targetIssueId,
                    ProjectId = projectId,
                    Outcomes = outcomeIds.Select(id => new OutcomeOutgoingDto
                    {
                        Id = id,
                        UncertaintyId = uncertaintyId,
                        ProjectId = projectId
                    }).ToList()
                }
            }
        };
        var edge = new EdgeOutgoingDto
        {
            ProjectId = projectId,
            TailIssueId = parentIssueId,
            HeadIssueId = targetIssueId
        };

        return new ProbabilityFixture(
            projectId,
            uncertaintyId,
            optionIds,
            outcomeIds,
            issues,
            edge);
    }

    private sealed record ProbabilityFixture(
        Guid ProjectId,
        Guid UncertaintyId,
        Guid[] OptionIds,
        Guid[] OutcomeIds,
        IssueOutgoingDto[] Issues,
        EdgeOutgoingDto Edge);
}
