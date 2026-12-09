using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.Configuration;
using PrismaApi.Application.Interfaces.Services;
using PrismaApi.Domain.Dtos;

namespace PrismaApi.Application.Services;

public class GitHubApiService : IGitHubApiService
{
    private const string Owner = "equinor";
    private const string Repository = "prisma-decision";
    private readonly HttpClient _httpClient;
    private readonly IConfiguration _configuration;
    private readonly IGitHubApiTokenService _tokenService;
    private readonly IPrismaDecisionAiApiService _aiApiService;

    public GitHubApiService(
        HttpClient httpClient,
        IConfiguration configuration,
        IGitHubApiTokenService tokenService,
        IPrismaDecisionAiApiService aiApi)
    {
        _httpClient = httpClient;
        _configuration = configuration;
        _tokenService = tokenService;
        _aiApiService = aiApi;
    }

    public async Task<List<GitHubIssueOutgoingDto>> GetOpenIssuesAsync(CancellationToken ct = default)
    {
        const int pageSize = 100;
        var installationToken = await _tokenService.GetInstallationTokenAsync(ct);
        var issues = new List<GitHubIssueOutgoingDto>();

        for (var page = 1; ; page++)
        {
            using var request = CreateRequest(HttpMethod.Get,
                $"repos/{Owner}/{Repository}/issues?state=open&per_page={pageSize}&page={page}");
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", installationToken);

            using var response = await _httpClient.SendAsync(request, ct);
            response.EnsureSuccessStatusCode();

            using var content = await response.Content.ReadAsStreamAsync(ct);
            using var document = await JsonDocument.ParseAsync(content, cancellationToken: ct);
            foreach (var issue in document.RootElement.EnumerateArray())
            {
                if (issue.TryGetProperty("pull_request", out _))
                {
                    continue;
                }
                issues.Add(new GitHubIssueOutgoingDto
                {
                    IssueNumber = issue.GetProperty("number").GetInt32(),
                    Feedback = issue.GetProperty("body").GetString()
                        ?? string.Empty,
                    IssueUrl = issue.GetProperty("html_url").GetString()
                        ?? string.Empty,
                    // get the issue types
                    Type = issue.TryGetProperty("type", out var typeElement) &&
                            typeElement.ValueKind == JsonValueKind.Object &&
                            typeElement.TryGetProperty("name", out var nameElement) &&
                            nameElement.GetString() is string typeName
                                ? typeName
                                : string.Empty
                });
            }

            if (document.RootElement.GetArrayLength() < pageSize)
            {
                return issues;
            }
        }
    }

    public async Task<GitHubIssueDuplicateCheckResultDto?> CheckIssueDuplicatesAsync(
        GitHubIssueIncomingDto dto, CancellationToken ct = default)
    {
        var existingIssues = await GetOpenIssuesAsync(ct);
        return await _aiApiService.CheckIssueDuplicatesAsync(dto, existingIssues, ct);
    }

    public async Task<GitHubIssueOutgoingDto> CreateIssueAsync(GitHubIssueIncomingDto dto, CancellationToken ct = default)
    {
        var installationToken = await _tokenService.GetInstallationTokenAsync(ct);
        var duplicateCheckResult = await CheckIssueDuplicatesAsync(dto, ct);
        var duplicateIssueNumbers = duplicateCheckResult?.Duplicates
            .Select(duplicate => duplicate.IssueNumber)
            .Where(issueNumber => issueNumber > 0)
            .ToArray() ?? [];

        using var request = CreateRequest(HttpMethod.Post, $"repos/{Owner}/{Repository}/issues");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", installationToken);

        request.Content = JsonContent.Create(new
        {
            title = duplicateCheckResult?.Title,
            body = duplicateIssueNumbers.Length > 0
                ? $"Duplicate of {string.Join(", ", duplicateIssueNumbers.Select(issueNumber => $"#{issueNumber}"))}\n\n{dto.Feedback}"
                : dto.Feedback,
            labels = duplicateIssueNumbers.Length > 0 ? new[] { "duplicate" } : Array.Empty<string>(),
            type = dto.Type
        });

        using var response = await _httpClient.SendAsync(request, ct);
        response.EnsureSuccessStatusCode();

        using var content = await response.Content.ReadAsStreamAsync(ct);
        using var document = await JsonDocument.ParseAsync(content, cancellationToken: ct);
        return new GitHubIssueOutgoingDto
        {
            IssueNumber = document.RootElement.GetProperty("number").GetInt32(),
            Feedback = document.RootElement.GetProperty("body").GetString() ?? string.Empty,
            Type = dto.Type,
            IssueUrl = document.RootElement.GetProperty("html_url").GetString() ?? string.Empty
        };
    }

    private HttpRequestMessage CreateRequest(HttpMethod method, string path)
        => GitHubApiRequest.Create(_configuration, method, path);
}
