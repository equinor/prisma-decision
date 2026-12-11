using System.Net.Http.Headers;
using Microsoft.Extensions.Configuration;

namespace PrismaApi.Application.Services;

internal static class GitHubApiRequest
{
    public static HttpRequestMessage Create(IConfiguration configuration, HttpMethod method, string path)
    {
        var baseUrl = configuration["GitHubApi:BaseUrl"] ?? "https://api.github.com/";
        var request = new HttpRequestMessage(method, new Uri(new Uri(baseUrl.TrimEnd('/') + "/"), path));
        request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/vnd.github+json"));
        request.Headers.UserAgent.ParseAdd("PrismaDecisionApi");
        request.Headers.Add("X-GitHub-Api-Version", "2022-11-28");
        return request;
    }
}
