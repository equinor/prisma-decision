using System.Text.Json;
using Microsoft.EntityFrameworkCore.ChangeTracking;

namespace PrismaApi.Domain.Entities;

public sealed class DiscreteRowData
{
    public List<Guid> ParentOutcomeIds { get; set; } = [];
    public List<Guid> ParentOptionIds { get; set; } = [];
    public Dictionary<Guid, double> Values { get; set; } = [];

    public void Canonicalize()
    {
        ParentOutcomeIds = ParentOutcomeIds.Distinct().Order().ToList();
        ParentOptionIds = ParentOptionIds.Distinct().Order().ToList();
        Values = Values.OrderBy(pair => pair.Key).ToDictionary();
    }

    internal static string Serialize(DiscreteRowData data) =>
        JsonSerializer.Serialize(data);

    internal static DiscreteRowData Deserialize(string json) =>
        JsonSerializer.Deserialize<DiscreteRowData>(json)
        ?? throw new InvalidOperationException("Stored discrete row JSON is invalid.");

    internal static ValueComparer<DiscreteRowData> Comparer { get; } = new(
        (left, right) =>
            ReferenceEquals(left, right) ||
            left != null && right != null && Serialize(left) == Serialize(right),
        value => value == null ? 0 : Serialize(value).GetHashCode(),
        value => value == null ? new DiscreteRowData() : Deserialize(Serialize(value)));
}
