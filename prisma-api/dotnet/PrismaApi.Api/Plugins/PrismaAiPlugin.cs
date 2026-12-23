using Microsoft.Identity.Web;
using NexusLabs.Needlr.AspNet;
using PrismaApi.Application.Interfaces.Services;
using PrismaApi.Application.Services;

namespace PrismaApi.Api.Plugins;

internal sealed class PrismaDecisionAiApiPlugin : IWebApplicationBuilderPlugin
{
    public void Configure(WebApplicationBuilderPluginOptions options)
    {
        var environment = options.Builder.Environment;
        if (environment.IsEnvironment("Public") || environment.IsEnvironment("Research"))
        {
            options.Builder.Services.AddScoped<IPrismaDecisionAiApiService>(_ =>
                throw new InvalidOperationException(
                    "The Prisma Decision AI API is not available in Public or Research mode."));
            return;
        }
        options.Builder.Services.AddDownstreamApi(
            PrismaDecisionAiApiService.ServiceName,
            options.Builder.Configuration.GetSection(PrismaDecisionAiApiService.ServiceName));

        options.Builder.Services.AddHttpClient(PrismaDecisionAiApiService.ServiceName)
            .ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false });

        options.Builder.Services.AddScoped<IPrismaDecisionAiApiService, PrismaDecisionAiApiService>();
    }
}