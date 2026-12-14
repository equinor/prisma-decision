using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.Identity.Web;
using NexusLabs.Needlr.AspNet;
using PrismaApi.Api.SecurityPolicy;


namespace PrismaApi.Api.Plugins
{
    internal sealed class AuthPlugin : IWebApplicationBuilderPlugin
    {
        public void Configure(WebApplicationBuilderPluginOptions options)
        {
            var environmentName = Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT")
                ?? Environment.GetEnvironmentVariable("DOTNET_ENVIRONMENT")
                ?? "Production";

            if (environmentName.Equals("Local", StringComparison.OrdinalIgnoreCase))
                options.Builder.Configuration.AddUserSecrets<Program>();

            var isPublicInstance = environmentName.Equals("Public", StringComparison.OrdinalIgnoreCase);
            var isResearchInstance = environmentName.Equals("Research", StringComparison.OrdinalIgnoreCase);

            if (!isPublicInstance && !isResearchInstance)
            {

                var installationId = Environment.GetEnvironmentVariable("GITHUB_INSTALLATION_ID");
                var appId = Environment.GetEnvironmentVariable("APP_ID");
                var privateKeyBase64 = Environment.GetEnvironmentVariable("GITHUB_PRIVATE_KEY_BASE64");
                if (!string.IsNullOrEmpty(installationId) && !string.IsNullOrEmpty(appId) && !string.IsNullOrEmpty(privateKeyBase64))
                {
                    options.Builder.Configuration["GitHubApi:InstallationId"] = installationId;
                    options.Builder.Configuration["GitHubApi:AppId"] = appId;
                    options.Builder.Configuration["GitHubApi:PrivateKeyBase64"] = privateKeyBase64;
                }

                var clientSecret = Environment.GetEnvironmentVariable("CLIENT_SECRET");
                if (!string.IsNullOrEmpty(clientSecret))
                {
                    options.Builder.Configuration["AzureAd:ClientSecret"] = clientSecret;
                }

                options.Builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
                    .AddMicrosoftIdentityWebApi(options.Builder.Configuration, "AzureAd")
                    .EnableTokenAcquisitionToCallDownstreamApi()
                    .AddDownstreamApi("FastApi", options.Builder.Configuration.GetSection("FastApiService"))
                    .AddMicrosoftGraph(options.Builder.Configuration.GetSection("GraphApi"))
                    .AddInMemoryTokenCaches();
            }
            options.Builder.Services.AddAuthorization(options =>
            {
                options.AddPolicy(AppRolesPolicy.UserRoleRequired, policy =>
                {
                    if (isPublicInstance || isResearchInstance)
                    {
                        policy.RequireAssertion(_ => true);
                    }
                    else
                    {
                        AppRolesPolicy.AddPrismaDecisionUserPolicy(policy);
                    }
                });
            });

        }

    }
}