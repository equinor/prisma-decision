using Microsoft.AspNetCore.Mvc;
using PrismaApi.Application.Interfaces.Services;
using PrismaApi.Domain.Dtos;
using PrismaApi.Domain.Extensions;
using System.Net;
using PrismaApi.Api.Extensions;

namespace PrismaApi.Api.Controllers;

[ApiController]

public class SolversController : PrismaBaseController
{
    private readonly IFastApiService _fastApiService;
    private readonly IUserService _userService;
    public SolversController(IFastApiService fastApiService, IUserService userService)
    {
        _fastApiService = fastApiService;
        _userService = userService;
    }

    [HttpGet("solvers/project/{projectId:guid}/decision_tree/v2")]
    public async Task<ActionResult<ApiResponseDto>> GetSolutionAsDecisionTreeAsync(
        [FromRoute] Guid projectId,
        [FromQuery(Name = "enforce_no_forgetting")] bool enforceNoForgetting = false,
        CancellationToken ct = default)
    {
        UserOutgoingDto user = HttpContext.GetLoadedUser();
        var endpoint = $"/solvers/project/{projectId}/decision_tree/v2?enforce_no_forgetting={enforceNoForgetting.ToString().ToLowerInvariant()}";
        var fastApiResponse = await _fastApiService.SendInfluenceDiagramToFastApiAsync(projectId, endpoint, user, restrictInfluenceDiagram: true, ct: ct);
        if (fastApiResponse.StatusCode == HttpStatusCode.OK)
        {
            return Ok(!string.IsNullOrEmpty(fastApiResponse.Content) ? fastApiResponse.Content.SanitizeLogString() : null);
        }

        return StatusCode((int)fastApiResponse.StatusCode, fastApiResponse.Content);
    }

    [HttpPost("solvers/project/{projectId:guid}/partial_decision_tree/v3")]
    public async Task<ActionResult<ApiResponseDto>> GetSolutionAsDecisionTreeV3Async(
        [FromRoute] Guid projectId,
        [FromBody] List<List<Guid>> paths,
        [FromQuery(Name = "enforce_no_forgetting")] bool enforceNoForgetting = false,
        CancellationToken ct = default)
    {
        UserOutgoingDto user = HttpContext.GetLoadedUser();
        var endpoint = $"/solvers/project/{projectId}/partial_decision_tree/v3?enforce_no_forgetting={enforceNoForgetting.ToString().ToLowerInvariant()}";
        var fastApiResponse = await _fastApiService.SendPartialInfluenceDiagramToFastApiAsync(projectId, endpoint, paths, user, ct);
        if (fastApiResponse.StatusCode == HttpStatusCode.OK)
        {
            return Ok(!string.IsNullOrEmpty(fastApiResponse.Content) ? fastApiResponse.Content.SanitizeLogString() : null);
        }

        return StatusCode((int)fastApiResponse.StatusCode, fastApiResponse.Content);
    }

    [HttpGet("solvers/project/{projectId:guid}")]
    public async Task<ActionResult<ApiResponseDto>> GetSolutionAsync(
        [FromRoute] Guid projectId,
        [FromQuery(Name = "enforce_no_forgetting")] bool enforceNoForgetting = false,
        CancellationToken ct = default)
    {
        UserOutgoingDto user = HttpContext.GetLoadedUser();
        var endpoint = $"/solvers/project/{projectId}?enforce_no_forgetting={enforceNoForgetting.ToString().ToLowerInvariant()}";
        var fastApiResponse = await _fastApiService.SendInfluenceDiagramToFastApiAsync(projectId, endpoint, user, restrictInfluenceDiagram: true, ct: ct);
        if (fastApiResponse.StatusCode == HttpStatusCode.OK)
        {
            return Ok(!string.IsNullOrEmpty(fastApiResponse.Content) ? fastApiResponse.Content.SanitizeLogString() : null);
        }

        return StatusCode((int)fastApiResponse.StatusCode, fastApiResponse.Content);
    }

    [HttpPost("solvers/project/{projectId:guid}/value_of_perfect_information")]
    [ProducesResponseType<List<ValueOfPerfectInformationDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<List<ValueOfPerfectInformationDto>>> GetValueOfPerfectInformationAsync(
        [FromRoute] Guid projectId,
        [FromBody] ValueOfPerfectInformationRequestDto request,
        [FromQuery(Name = "enforce_no_forgetting")] bool enforceNoForgetting = false,
        CancellationToken ct = default)
    {
        UserOutgoingDto user = HttpContext.GetLoadedUser();
        var endpoint = $"/solvers/project/{projectId}/value_of_perfect_information?enforce_no_forgetting={enforceNoForgetting.ToString().ToLowerInvariant()}";
        var fastApiResponse = await _fastApiService
            .SendInfluenceDiagramValueOfPerfectInformationToFastApiAsync(projectId, endpoint, request, user, ct);

        if (fastApiResponse.StatusCode == HttpStatusCode.OK)
        {
            return Content(fastApiResponse.Content ?? "{}", "application/json");
        }

        return StatusCode((int)fastApiResponse.StatusCode, fastApiResponse.Content);
    }

    [HttpGet("solvers/project/{projectId:guid}/export")]
    public async Task<IActionResult> ExportPyagrumModelAsync([FromRoute] Guid projectId, CancellationToken ct = default)
    {
        UserOutgoingDto user = HttpContext.GetLoadedUser();
        var fastApiResponse = await _fastApiService.SendInfluenceDiagramToFastApiAsync(projectId, $"/solvers/project/{projectId}/export", user,restrictInfluenceDiagram: true, ct);
        if (fastApiResponse.StatusCode == HttpStatusCode.OK)
        {
            return Content(fastApiResponse.Content ?? "{}", "application/json");
        }

        return StatusCode((int)fastApiResponse.StatusCode, fastApiResponse.Content);
    }

    [HttpGet("solvers/project/{projectId:guid}/margins")]
    public async Task<IActionResult> GetMarginsAsync(
        [FromRoute] Guid projectId,
        [FromQuery(Name = "enforce_no_forgetting")] bool enforceNoForgetting = false,
        CancellationToken ct = default)
    {
        UserOutgoingDto user = HttpContext.GetLoadedUser();
        var endpoint = $"/solvers/project/{projectId}/margins?enforce_no_forgetting={enforceNoForgetting.ToString().ToLowerInvariant()}";
        var fastApiResponse = await _fastApiService.SendInfluenceDiagramToFastApiAsync(projectId, endpoint, user, restrictInfluenceDiagram: false, ct: ct);
        if (fastApiResponse.StatusCode == HttpStatusCode.OK)
        {
            return Content(fastApiResponse.Content ?? "{}", "application/json");
        }

        return StatusCode((int)fastApiResponse.StatusCode, fastApiResponse.Content);
    }

    [HttpPost("solvers/project/{projectId:guid}/with_evidence")]
    public async Task<ActionResult<ApiResponseDto>> GetSolutionWithEvidenceAsync(
        [FromRoute] Guid projectId,
        [FromBody] List<EvidenceRequestDto> evidence,
        [FromQuery(Name = "enforce_no_forgetting")] bool enforceNoForgetting = false,
        CancellationToken ct = default)
    {
        UserOutgoingDto user = HttpContext.GetLoadedUser();
        var endpoint = $"/solvers/project/{projectId}/with_evidence?enforce_no_forgetting={enforceNoForgetting.ToString().ToLowerInvariant()}";
        var fastApiResponse = await _fastApiService.SendInfluenceDiagramWithEvidenceToFastApiAsync(projectId, endpoint, evidence, user, ct);
        if (fastApiResponse.StatusCode == HttpStatusCode.OK)
        {
            return Ok(!string.IsNullOrEmpty(fastApiResponse.Content) ? fastApiResponse.Content.SanitizeLogString() : null);
        }

        return StatusCode((int)fastApiResponse.StatusCode, fastApiResponse.Content);
    }

    [HttpPost("solvers/project/{projectId:guid}/policy_table")]
    public async Task<ActionResult<List<PolicyTableOutgoingDto>>> GetPolicyTableAsync(
        [FromRoute] Guid projectId,
        [FromBody] EvidenceRequestDto? evidence = null,
        [FromQuery(Name = "enforce_no_forgetting")] bool enforceNoForgetting = false,
        CancellationToken ct = default)
    {
        UserOutgoingDto user = HttpContext.GetLoadedUser();
        var endpoint = $"/solvers/project/{projectId}/policy_table?enforce_no_forgetting={enforceNoForgetting.ToString().ToLowerInvariant()}";
        var fastApiResponse = await _fastApiService.SendInfluenceDiagramPolicyTableToFastApiAsync(projectId, endpoint, evidence, user, ct);
        if (fastApiResponse.StatusCode == HttpStatusCode.OK)
        {
            return Ok(_fastApiService.ParsePolicyTableResponse(fastApiResponse.Content));
        }
        return StatusCode((int)fastApiResponse.StatusCode, fastApiResponse.Content);
    }
}
