using PrismaApi.Domain.Constants;

namespace PrismaApi.Domain.Extensions;

public static class ProjectRoleTypeExtensions
{
    public static bool IsFacilitator(this string role) =>
        string.Equals(role, ProjectRoleType.Facilitator.ToString(), StringComparison.OrdinalIgnoreCase);
}
public static class ObjectiveTypeExtensions
{
    private static readonly string[] Levels =
    [
        ObjectiveType.Strategic.ToString(),
        ObjectiveType.Fundamental.ToString(),
        ObjectiveType.Mean.ToString(),
    ];

    /// <summary>An objective can only be supported by objectives on the level directly below it.</summary>
    public static bool CanBeSupportedBy(this string parentType, string childType)
    {
        var parentLevel = Array.FindIndex(Levels, level => string.Equals(level, parentType, StringComparison.OrdinalIgnoreCase));
        var childLevel = Array.FindIndex(Levels, level => string.Equals(level, childType, StringComparison.OrdinalIgnoreCase));
        return parentLevel >= 0 && childLevel == parentLevel + 1;
    }
}
