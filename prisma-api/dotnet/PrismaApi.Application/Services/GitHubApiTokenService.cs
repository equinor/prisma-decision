using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;
using PrismaApi.Application.Interfaces.Services;
using PrismaApi.Infrastructure.Caching;

namespace PrismaApi.Application.Services;

public class GitHubApiTokenService : IGitHubApiTokenService
{
    private const string InstallationTokenCacheKey = "GitHubApiInstallationToken";
    private readonly HttpClient _httpClient;
    private readonly IConfiguration _configuration;
    private readonly IMemoryCache _memoryCache;

    public GitHubApiTokenService(HttpClient httpClient, IConfiguration configuration, IMemoryCache memoryCache)
    {
        _httpClient = httpClient;
        _configuration = configuration;
        _memoryCache = memoryCache;
    }

    public async Task<string> GetInstallationTokenAsync(CancellationToken ct = default)
    {
        if (_memoryCache.TryGetValue(InstallationTokenCacheKey, out string? cachedToken) && cachedToken != null)
        {
            return cachedToken;
        }

        var installationId = GetRequiredConfiguration("GitHubApi:InstallationId");
        using var request = GitHubApiRequest.Create(_configuration, HttpMethod.Post,
            $"app/installations/{installationId}/access_tokens");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", CreateAppJwt());
        request.Content = JsonContent.Create(new { });

        using var response = await _httpClient.SendAsync(request, ct);
        var responseContent = await response.Content.ReadAsStringAsync(ct);
        response.EnsureSuccessStatusCode();

        using var document = JsonDocument.Parse(responseContent);
        var token = document.RootElement.GetProperty("token").GetString()
            ?? throw new InvalidOperationException("GitHub did not return an installation token.");
        var expiresAt = document.RootElement.GetProperty("expires_at").GetDateTimeOffset();
        _memoryCache.AddCacheItem(
            new CacheItem { CacheKey = InstallationTokenCacheKey },
            expiresAt.AddMinutes(-5) - DateTimeOffset.UtcNow,
            token);
        return token;
    }

    private string CreateAppJwt()
    {
        var appId = GetRequiredConfiguration("GitHubApi:AppId");
        string privateKeyBase64 = GetRequiredConfiguration("GitHubApi:PrivateKeyBase64");
        var privateKey = Encoding.UTF8.GetString(Convert.FromBase64String(privateKeyBase64));
        var now = DateTimeOffset.UtcNow;
        var header = Base64UrlEncode(JsonSerializer.SerializeToUtf8Bytes(new { alg = "RS256", typ = "JWT" }));
        var payload = Base64UrlEncode(JsonSerializer.SerializeToUtf8Bytes(new
        {
            iat = now.AddSeconds(-60).ToUnixTimeSeconds(),
            exp = now.AddMinutes(9).ToUnixTimeSeconds(),
            iss = appId
        }));
        var unsignedToken = $"{header}.{payload}";

        using var rsa = RSA.Create();
        rsa.ImportFromPem(privateKey);
        var signature = rsa.SignData(Encoding.UTF8.GetBytes(unsignedToken), HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
        return $"{unsignedToken}.{Base64UrlEncode(signature)}";
    }

    private string GetRequiredConfiguration(string key)
        => _configuration[key] ?? throw new InvalidOperationException($"Missing required configuration: {key}");

    private static string Base64UrlEncode(byte[] value)
        => Convert.ToBase64String(value).TrimEnd('=').Replace('+', '-').Replace('/', '_');
}
