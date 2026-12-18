using Microsoft.AspNetCore.Mvc;
using PrismaApi.Application.Interfaces.Services;
using PrismaApi.Domain.Dtos;
using PrismaApi.Api.Extensions;
using PrismaApi.Infrastructure.Context;

namespace PrismaApi.Api.Controllers;

[ApiController]
[Route("")]
public class ObjectiveEdgesController : PrismaBaseEntityController
{
    private readonly IObjectiveEdgeService _objectiveEdgeService;

    public ObjectiveEdgesController(IObjectiveEdgeService objectiveEdgeService, AppDbContext dbContext)
        : base(dbContext)
    {
        _objectiveEdgeService = objectiveEdgeService;
    }

    [HttpPost("objective-edges")]
    public async Task<ActionResult<List<ObjectiveEdgeOutgoingDto>>> CreateObjectiveEdges([FromBody] List<ObjectiveEdgeIncomingDto> dtos, CancellationToken ct = default)
    {
        UserOutgoingDto user = HttpContext.GetLoadedUser();

        await BeginTransactionAsync(ct);
        try
        {
            var result = await _objectiveEdgeService.CreateAsync(dtos, user, ct);
            await CommitTransactionAsync(ct);
            return Ok(result);
        }
        catch
        {
            await RollbackTransactionAsync(CancellationToken.None);
            throw;
        }
    }

    [HttpGet("objective-edges/{id:guid}")]
    public async Task<ActionResult<ObjectiveEdgeOutgoingDto>> GetObjectiveEdge(Guid id, CancellationToken ct = default)
    {
        UserOutgoingDto user = HttpContext.GetLoadedUser();
        var result = await _objectiveEdgeService.GetAsync(new List<Guid> { id }, user, ct);
        return result.Count > 0 ? Ok(result[0]) : NotFound();
    }

    [HttpGet("objective-edges")]
    public async Task<ActionResult<List<ObjectiveEdgeOutgoingDto>>> GetAllObjectiveEdges(CancellationToken ct = default)
    {
        UserOutgoingDto user = HttpContext.GetLoadedUser();
        var result = await _objectiveEdgeService.GetAllAsync(user, ct);
        return Ok(result);
    }

    [HttpGet("projects/{projectId:guid}/objective-edges")]
    public async Task<ActionResult<List<ObjectiveEdgeOutgoingDto>>> GetObjectiveEdgesByProject(Guid projectId, CancellationToken ct = default)
    {
        UserOutgoingDto user = HttpContext.GetLoadedUser();
        var result = await _objectiveEdgeService.GetByProjectAsync(projectId, user, ct);
        return Ok(result);
    }

    [HttpDelete("objective-edges/{id:guid}")]
    public async Task<IActionResult> DeleteObjectiveEdge(Guid id, CancellationToken ct = default)
    {
        UserOutgoingDto user = HttpContext.GetLoadedUser();

        await BeginTransactionAsync(ct);
        try
        {
            await _objectiveEdgeService.DeleteAsync(new List<Guid> { id }, user, ct);
            await CommitTransactionAsync(ct);
            return NoContent();
        }
        catch
        {
            await RollbackTransactionAsync(CancellationToken.None);
            throw;
        }
    }

    [HttpDelete("objective-edges")]
    public async Task<IActionResult> DeleteObjectiveEdges([FromQuery] List<Guid> ids, CancellationToken ct = default)
    {
        UserOutgoingDto user = HttpContext.GetLoadedUser();

        await BeginTransactionAsync(ct);
        try
        {
            await _objectiveEdgeService.DeleteAsync(ids, user, ct);
            await CommitTransactionAsync(ct);
            return NoContent();
        }
        catch
        {
            await RollbackTransactionAsync(CancellationToken.None);
            throw;
        }
    }
}
