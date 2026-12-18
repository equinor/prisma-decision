using PrismaApi.Domain.Dtos;

namespace PrismaApi.Application.Interfaces.Services;

public interface IObjectiveEdgeService
{
    Task<List<ObjectiveEdgeOutgoingDto>> CreateAsync(List<ObjectiveEdgeIncomingDto> dtos, UserOutgoingDto user, CancellationToken ct = default);
    Task DeleteAsync(List<Guid> ids, UserOutgoingDto user, CancellationToken ct = default);
    Task<List<ObjectiveEdgeOutgoingDto>> GetAsync(List<Guid> ids, UserOutgoingDto user, CancellationToken ct = default);
    Task<List<ObjectiveEdgeOutgoingDto>> GetByProjectAsync(Guid projectId, UserOutgoingDto user, CancellationToken ct = default);
    Task<List<ObjectiveEdgeOutgoingDto>> GetAllAsync(UserOutgoingDto user, CancellationToken ct = default);
}
