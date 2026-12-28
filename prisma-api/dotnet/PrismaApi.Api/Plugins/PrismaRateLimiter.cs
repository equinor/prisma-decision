using System.Threading.RateLimiting;
using NexusLabs.Needlr;
using NexusLabs.Needlr.AspNet;

namespace PrismaApi.Api.Plugins
{
    internal sealed class PrismaRateLimiter : IServiceCollectionPlugin, IWebApplicationPlugin
    {
        public void Configure(ServiceCollectionPluginOptions options)
        {
            bool NotRunningIntegrationTests = !string.Equals(
                Environment.GetEnvironmentVariable("INTEGRATION_TEST_RUN"), "true",
                StringComparison.OrdinalIgnoreCase);
            const int defaultLimit = 150;

            options.Services.AddRateLimiter(options =>
            {
                options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(
                    httpContext =>
                        RateLimitPartition.GetFixedWindowLimiter(
                            httpContext.User.Identity?.Name ??
                            httpContext.Request.Headers.Host.ToString(),
                            _ => new FixedWindowRateLimiterOptions
                            {
                                AutoReplenishment = true,
                                PermitLimit = defaultLimit,
                                QueueLimit = defaultLimit * 2,
                                Window = NotRunningIntegrationTests
                                    ? TimeSpan.FromSeconds(2)
                                    : TimeSpan.FromSeconds(30)
                            }));

                options.OnRejected = async (context, token) =>
                {
                    context.HttpContext.Response.Headers.ContentType = "application/json";
                    context.HttpContext.Response.StatusCode = 429;
                    if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
                    {
                        context.HttpContext.Response.Headers.RetryAfter = $"{retryAfter.TotalSeconds}";

                        await context.HttpContext.Response.WriteAsync($"Too many requests. Please try again after {retryAfter.TotalSeconds} second(s).", cancellationToken: token);
                    }
                    else
                    {
                        await context.HttpContext.Response.WriteAsync("Too many requests. Please try again later.", cancellationToken: token);
                    }
                };
            });
        }

        public void Configure(WebApplicationPluginOptions options)
        {
            // No additional configuration needed for the web application at this time.
        }
    }
}