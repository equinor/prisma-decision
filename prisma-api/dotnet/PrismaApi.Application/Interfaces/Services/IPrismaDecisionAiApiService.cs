using PrismaApi.Domain.Dtos;

namespace PrismaApi.Application.Interfaces.Services;

public interface IPrismaDecisionAiApiService
{
    Task<HttpResponseMessage> SendAsync(
        HttpMethod method, string relativePath, HttpContent? content, CancellationToken cancellationToken);

    Task<GitHubIssueDuplicateCheckResultDto> CheckIssueDuplicatesAsync(
        GitHubIssueIncomingDto issue,
        IReadOnlyCollection<GitHubIssueOutgoingDto> existingIssues,
        CancellationToken ct = default);
}
