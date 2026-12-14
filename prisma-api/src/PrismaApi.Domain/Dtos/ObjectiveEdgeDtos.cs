using System;
using System.Text.Json.Serialization;

namespace PrismaApi.Domain.Dtos;

public class ObjectiveEdgeDto
{
    [JsonPropertyName("id")]
    public Guid Id { get; set; } = Guid.NewGuid();
    [JsonPropertyName("project_id")]
    public Guid ProjectId { get; set; }
    [JsonPropertyName("parent_objective_id")]
    public Guid ParentObjectiveId { get; set; }
    [JsonPropertyName("child_objective_id")]
    public Guid ChildObjectiveId { get; set; }
}

public class ObjectiveEdgeIncomingDto : ObjectiveEdgeDto
{
}

public class ObjectiveEdgeOutgoingDto : ObjectiveEdgeDto
{
    [JsonPropertyName("created_at")]
    public DateTimeOffset CreatedAt { get; set; }
}
