namespace PrismaApi.Application.Interfaces.Services;

public interface IGitHubApiTokenService
{
    Task<string> GetInstallationTokenAsync(CancellationToken ct = default);
}
