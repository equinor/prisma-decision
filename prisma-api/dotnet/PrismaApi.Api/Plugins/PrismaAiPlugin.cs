using Microsoft.Identity.Web;
using NexusLabs.Needlr.AspNet;
using PrismaApi.Application.Interfaces.Services;
using PrismaApi.Application.Services;

namespace PrismaApi.Api.Plugins;

internal sealed class PrismaDecisionAiApiPlugin : IWebApplicationBuilderPlugin
{
    public void Configure(WebApplicationBuilderPluginOptions options)
    {
        options.Builder.Services.AddDownstreamApi(
            PrismaDecisionAiApiService.ServiceName,
            options.Builder.Configuration.GetSection(PrismaDecisionAiApiService.ServiceName));

        options.Builder.Services.AddScoped<IPrismaDecisionAiApiService, PrismaDecisionAiApiService>();
    }
}