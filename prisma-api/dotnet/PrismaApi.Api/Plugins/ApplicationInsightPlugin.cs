using NexusLabs.Needlr.AspNet;
using Azure.Monitor.OpenTelemetry.AspNetCore;
using System;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace PrismaApi.Api.Plugins
{
    internal sealed class ApplicationInsightPlugin : IWebApplicationBuilderPlugin
    {
        public void Configure(WebApplicationBuilderPluginOptions options)
        {
            var appInsightsConnectionString = Environment.GetEnvironmentVariable("APPLICATION_INSIGHTS_CONNECTIONSTRING") ?? options.Builder.Configuration.GetSection("ApplicationInsights:ConnectionString").Value;
            var isResearchInstance = options.Builder.Environment.EnvironmentName.Equals("Research", StringComparison.OrdinalIgnoreCase);
            if (!string.IsNullOrEmpty(appInsightsConnectionString) && options.Builder.Environment.EnvironmentName != "Local" && !isResearchInstance)
            {
                options.Builder.Services.AddOpenTelemetry().UseAzureMonitor(options =>
                {
                    options.ConnectionString = appInsightsConnectionString;
                });
            }
            options.Builder.Services.AddMemoryCache(cacheOptions =>
            {
                cacheOptions.TrackStatistics = options.Builder.Environment.IsDevelopment() || options.Builder.Environment.IsEnvironment("Local");
            });

        }



    }
}