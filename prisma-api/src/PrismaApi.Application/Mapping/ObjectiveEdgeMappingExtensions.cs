using System.Collections.Generic;
using System.Linq;
using PrismaApi.Domain.Dtos;
using PrismaApi.Domain.Entities;

namespace PrismaApi.Application.Mapping;

public static class ObjectiveEdgeMappingExtensions
{
    public static ObjectiveEdgeOutgoingDto ToOutgoingDto(this ObjectiveEdge entity)
    {
        return new ObjectiveEdgeOutgoingDto
        {
            Id = entity.Id,
            ProjectId = entity.ProjectId,
            ParentObjectiveId = entity.ParentObjectiveId,
            ChildObjectiveId = entity.ChildObjectiveId,
            CreatedAt = entity.CreatedAt,
        };
    }

    public static List<ObjectiveEdgeOutgoingDto> ToOutgoingDtos(this IEnumerable<ObjectiveEdge> entities)
    {
        return entities.Select(ToOutgoingDto).ToList();
    }

    public static ObjectiveEdge ToEntity(this ObjectiveEdgeIncomingDto dto)
    {
        return new ObjectiveEdge
        {
            Id = dto.Id,
            ProjectId = dto.ProjectId,
            ParentObjectiveId = dto.ParentObjectiveId,
            ChildObjectiveId = dto.ChildObjectiveId,
        };
    }

    public static List<ObjectiveEdge> ToEntities(this IEnumerable<ObjectiveEdgeIncomingDto> dtos)
    {
        return dtos.Select(ToEntity).ToList();
    }
}
