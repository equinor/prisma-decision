using PrismaApi.Domain.Constants;

namespace PrismaApi.Domain.Extensions;

public static class ProjectRoleTypeExtensions
{
    public static bool IsFacilitator(this string role) =>
        string.Equals(role, ProjectRoleType.Facilitator.ToString(), StringComparison.OrdinalIgnoreCase);
}
public static class ObjectiveTypeExtensions
{
    private static readonly Dictionary<string, int> Levels = new(StringComparer.OrdinalIgnoreCase)
    {
        [nameof(ObjectiveType.Mean)] = 0,
        [nameof(ObjectiveType.Fundamental)] = 1,
        [nameof(ObjectiveType.Strategic)] = 2,
    };

    /// <summary>An objective can only be supported by objectives on the level directly below it.</summary>
    public static bool CanBeSupportedBy(this string parentType, string childType) =>
        Levels.TryGetValue(parentType, out var parentLevel) &&
        Levels.TryGetValue(childType, out var childLevel) &&
        parentLevel == childLevel + 1;
}
