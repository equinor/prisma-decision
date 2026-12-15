using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace PrismaApi.Domain.Dtos;

public class DiscreteProbabilityDto
{
    private Guid _legacyOutcomeId;
    [JsonPropertyName("id")]
    public Guid Id { get; set; } = Guid.NewGuid();
    [JsonPropertyName("uncertainty_id")]
    public Guid UncertaintyId { get; set; }
    [JsonPropertyName("project_id")]
    public required Guid ProjectId { get; set; }
    [JsonPropertyName("parent_outcome_ids")]
    public List<Guid> ParentOutcomeIds { get; set; } = new();
    [JsonPropertyName("parent_option_ids")]
    public List<Guid> ParentOptionIds { get; set; } = new();
    [JsonPropertyName("values")]
    public Dictionary<Guid, double> Values { get; set; } = new();
    [JsonIgnore]
    public Guid OutcomeId
    {
        get => Values.Keys.FirstOrDefault();
        set => _legacyOutcomeId = value;
    }
    [JsonIgnore]
    public double? Probability
    {
        get => Values.GetValueOrDefault(OutcomeId);
        set
        {
            if (value is not null && _legacyOutcomeId != Guid.Empty)
            {
                Values[_legacyOutcomeId] = value.Value;
            }
        }
    }
}

public class DiscreteUtilityDto
{
    private Guid _legacyValueMetricId;
    [JsonPropertyName("id")]
    public Guid Id { get; set; } = Guid.NewGuid();
    [JsonPropertyName("utility_id")]
    public Guid UtilityId { get; set; }
    [JsonPropertyName("parent_outcome_ids")]
    public List<Guid> ParentOutcomeIds { get; set; } = new();
    [JsonPropertyName("parent_option_ids")]
    public List<Guid> ParentOptionIds { get; set; } = new();
    [JsonPropertyName("project_id")]
    public required Guid ProjectId { get; set; }
    [JsonPropertyName("values")]
    public Dictionary<Guid, double> Values { get; set; } = new();
    [JsonIgnore]
    public Guid ValueMetricId
    {
        get => Values.Keys.FirstOrDefault();
        set => _legacyValueMetricId = value;
    }
    [JsonIgnore]
    public double? UtilityValue
    {
        get => Values.GetValueOrDefault(ValueMetricId);
        set
        {
            if (value is not null)
            {
                Values[
                    _legacyValueMetricId == Guid.Empty
                        ? Constants.DomainConstants.DefaultValueMetricId
                        : _legacyValueMetricId] = value.Value;
            }
        }
    }
}

public class DiscreteProbabilityCellDto
{
    [JsonPropertyName("id")]
    public Guid Id { get; set; } = Guid.NewGuid();
    [JsonPropertyName("outcome_id")]
    public Guid OutcomeId { get; set; }
    [JsonPropertyName("uncertainty_id")]
    public Guid UncertaintyId { get; set; }
    [JsonPropertyName("project_id")]
    public Guid ProjectId { get; set; }
    [JsonPropertyName("probability")]
    public double Probability { get; set; }
    [JsonPropertyName("parent_outcome_ids")]
    public List<Guid> ParentOutcomeIds { get; set; } = [];
    [JsonPropertyName("parent_option_ids")]
    public List<Guid> ParentOptionIds { get; set; } = [];
}

public class DiscreteUtilityCellDto
{
    [JsonPropertyName("id")]
    public Guid Id { get; set; } = Guid.NewGuid();
    [JsonPropertyName("value_metric_id")]
    public Guid ValueMetricId { get; set; }
    [JsonPropertyName("utility_id")]
    public Guid UtilityId { get; set; }
    [JsonPropertyName("project_id")]
    public Guid ProjectId { get; set; }
    [JsonPropertyName("utility_value")]
    public double UtilityValue { get; set; }
    [JsonPropertyName("parent_outcome_ids")]
    public List<Guid> ParentOutcomeIds { get; set; } = [];
    [JsonPropertyName("parent_option_ids")]
    public List<Guid> ParentOptionIds { get; set; } = [];
}
