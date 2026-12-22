using Cronos;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using PrismaApi.Application.Interfaces.Services;

namespace PrismaApi.Application.BackgroundServices;

public class UserQuotaResetBackgroundService(
    IServiceScopeFactory scopeFactory,
    ILogger<UserQuotaResetBackgroundService> logger) : BackgroundService
{
    private static readonly CronExpression MonthlySchedule = CronExpression.Parse("0 0 1 * *");
    private readonly TimeZoneInfo _timeZone = TimeZoneInfo.Utc;

    public static DateTimeOffset GetNextResetUtc(DateTimeOffset now, TimeZoneInfo timeZone)
    {
        return MonthlySchedule.GetNextOccurrence(now, timeZone)
            ?? throw new InvalidOperationException("The monthly quota reset has no future occurrence.");
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            var now = DateTimeOffset.UtcNow;
            var nextMonth = GetNextResetUtc(now, _timeZone);
            await Task.Delay(nextMonth - now, stoppingToken);

            var resetComplete = false;
            while (!resetComplete && !stoppingToken.IsCancellationRequested)
            {
                try
                {
                    using var scope = scopeFactory.CreateScope();
                    var service = scope.ServiceProvider.GetRequiredService<IUserService>();
                    await service.ResetQuotasAsync(stoppingToken);
                    logger.LogInformation("Monthly user quotas reset.");
                    resetComplete = true;
                }
                catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
                {
                    break;
                }
                catch (Exception ex)
                {
                    logger.LogError(ex, "Failed to reset monthly user quotas; the operation will be retried.");
                    await Task.Delay(TimeSpan.FromMinutes(1), stoppingToken);
                }
            }
        }
    }
}
