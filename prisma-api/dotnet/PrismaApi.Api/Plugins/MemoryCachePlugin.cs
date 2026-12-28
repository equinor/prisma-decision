using NexusLabs.Needlr.AspNet;

namespace PrismaApi.Api.Plugins
{
    internal sealed class MemoryCachePlugin : IWebApplicationBuilderPlugin
    {
        public void Configure(WebApplicationBuilderPluginOptions options)
        {
            options.Builder.Services.AddMemoryCache(cacheOptions =>
            {
                cacheOptions.TrackStatistics = options.Builder.Environment.IsDevelopment() || options.Builder.Environment.IsEnvironment("Local");
            });
        }
    }
}