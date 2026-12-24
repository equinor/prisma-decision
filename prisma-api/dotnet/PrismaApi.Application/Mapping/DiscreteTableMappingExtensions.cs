using PrismaApi.Domain.Dtos;
using PrismaApi.Domain.Entities;

namespace PrismaApi.Application.Mapping;

public static class DiscreteTableMappingExtensions
{
    public static DiscreteProbabilityDto ToDto(this DiscreteProbability entity) =>
        new()
        {
            Id = entity.Id,
            UncertaintyId = entity.UncertaintyId,
            ProjectId = entity.ProjectId,
            ParentOptionIds = [.. entity.Data.ParentOptionIds],
            ParentOutcomeIds = [.. entity.Data.ParentOutcomeIds],
            Values = new Dictionary<Guid, double>(entity.Data.Values)
        };

    public static DiscreteProbability ToEntity(this DiscreteProbabilityDto dto)
    {
        var data = CreateData(dto.ParentOutcomeIds, dto.ParentOptionIds, dto.Values);
        return new DiscreteProbability
        {
            Id = dto.Id,
            UncertaintyId = dto.UncertaintyId,
            ProjectId = dto.ProjectId,
            Data = data
        };
    }

    public static List<DiscreteProbabilityDto> ToDtos(this IEnumerable<DiscreteProbability> entities) =>
        entities.Select(ToDto).ToList();

    public static List<DiscreteProbability> ToEntities(this IEnumerable<DiscreteProbabilityDto> dtos) =>
        dtos.Select(ToEntity).ToList();

    public static DiscreteUtilityDto ToDto(this DiscreteUtility entity) =>
        new()
        {
            Id = entity.Id,
            UtilityId = entity.UtilityId,
            ProjectId = entity.ProjectId,
            ParentOptionIds = [.. entity.Data.ParentOptionIds],
            ParentOutcomeIds = [.. entity.Data.ParentOutcomeIds],
            Values = new Dictionary<Guid, double>(entity.Data.Values)
        };

    public static DiscreteUtility ToEntity(this DiscreteUtilityDto dto)
    {
        var data = CreateData(dto.ParentOutcomeIds, dto.ParentOptionIds, dto.Values);
        return new DiscreteUtility
        {
            Id = dto.Id,
            UtilityId = dto.UtilityId,
            ProjectId = dto.ProjectId,
            Data = data
        };
    }

    public static List<DiscreteUtilityDto> ToDtos(this IEnumerable<DiscreteUtility> entities) =>
        entities.Select(ToDto).ToList();

    public static List<DiscreteUtility> ToEntities(this IEnumerable<DiscreteUtilityDto> dtos) =>
        dtos.Select(ToEntity).ToList();

    private static DiscreteRowData CreateData(
        IEnumerable<Guid> parentOutcomeIds,
        IEnumerable<Guid> parentOptionIds,
        IReadOnlyDictionary<Guid, double> values)
    {
        var data = new DiscreteRowData
        {
            ParentOutcomeIds = parentOutcomeIds.ToList(),
            ParentOptionIds = parentOptionIds.ToList(),
            Values = values.ToDictionary()
        };
        data.Canonicalize();
        return data;
    }
}
