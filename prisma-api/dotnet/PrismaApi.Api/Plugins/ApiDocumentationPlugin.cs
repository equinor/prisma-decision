using NexusLabs.Needlr.AspNet;
using NexusLabs.Needlr;
using PrismaApi.Api.Configuration.JsonResponseOptions;
using PrismaApi.Api.SecurityPolicy;

namespace PrismaApi.Api.Plugins
{

    internal sealed class ApiDocumentationPlugin : IServiceCollectionPlugin, IWebApplicationPlugin
    {
        private static bool NotRunningIntegrationTests = !string.Equals(
                Environment.GetEnvironmentVariable("INTEGRATION_TEST_RUN"), "true",
                StringComparison.OrdinalIgnoreCase);

        public void Configure(ServiceCollectionPluginOptions options)
        {
            var allowedOrigins = options.Config.GetSection("AllowedOrigins").Get<string[]>()!;

            options.Services.AddControllers()
                .AddJsonOptions(options =>
                {
                    options.JsonSerializerOptions.Converters.Add(
                        new DateTimeOffsetJsonConverter());
                });

            options.Services.AddCors(options =>
            {
                options.AddPolicy(
                    CorsPolicy.AllowOriginsPolicy,
                    policy => CorsPolicy.AddCorsPolicy(policy, allowedOrigins)
                );
            });
            options.Services.AddControllers();
            options.Services.AddEndpointsApiExplorer();
            options.Services.AddSwaggerGen();

        }

        public void Configure(WebApplicationPluginOptions options)
        {
            var app = options.WebApplication;
            var isResearchInstance = app.Environment.EnvironmentName.Equals("Research", StringComparison.OrdinalIgnoreCase);
            var isPublicInstance = app.Environment.EnvironmentName.Equals("Public", StringComparison.OrdinalIgnoreCase);
            var configureMiddleware = NotRunningIntegrationTests &&
                (app.Environment.IsDevelopment() || app.Environment.IsEnvironment("Local") || isResearchInstance);
            if (configureMiddleware)
            {
                app.UseHttpsRedirection();
                // CORS must wrap middleware that can short-circuit requests.
                app.UseCors(CorsPolicy.AllowOriginsPolicy);

                app.UseRateLimiter();

                if (!isPublicInstance && !isResearchInstance)
                {
                    app.UseAuthorization();
                }
            }

            if (configureMiddleware || !NotRunningIntegrationTests)
            {
                app.MapControllers();
            }
        }
    }
}