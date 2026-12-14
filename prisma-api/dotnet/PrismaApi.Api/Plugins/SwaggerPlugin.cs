using Microsoft.OpenApi.Models;
using NexusLabs.Needlr;
using NexusLabs.Needlr.AspNet;

namespace PrismaApi.Api.Plugins
{
    internal sealed class SwaggerPlugin : IServiceCollectionPlugin, IWebApplicationPlugin
    {
        public void Configure(ServiceCollectionPluginOptions options)
        {
            options.Services.AddSwaggerGen(c =>
                {
                    var configuration = options.Config;
                    var tenantId = configuration.GetValue<string>("AzureAd:TenantId");
                    var audience = configuration.GetValue<string>("AzureAd:Audience");
                    const string scope = "Read";
                    c.SwaggerDoc("v1", new OpenApiInfo { Title = "Prisma API", Version = "v1" });

                    //var xmlFile = $"{Assembly.GetExecutingAssembly().GetName().Name}.xml";
                    //var xmlPath = Path.Combine(AppContext.BaseDirectory, xmlFile);
                    //c.IncludeXmlComments(xmlPath);

                    c.SupportNonNullableReferenceTypes();
                    c.AddSecurityDefinition("oauth2", new OpenApiSecurityScheme
                    {
                        Type = SecuritySchemeType.OAuth2,
                        Flows = new OpenApiOAuthFlows
                        {
                            AuthorizationCode = new OpenApiOAuthFlow
                            {
                                AuthorizationUrl =
                                    new Uri(
                                        $"https://login.microsoftonline.com/{tenantId}/oauth2/v2.0/authorize"),
                                TokenUrl = new Uri(
                                    $"https://login.microsoftonline.com/{tenantId}/oauth2/v2.0/token"),
                                Scopes = new Dictionary<string, string> { { $"{audience}/{scope}", scope } }
                            }
                        }
                    });
                    var securityRequirement = new OpenApiSecurityRequirement
                    {
                        {
                            new OpenApiSecurityScheme
                            {
                                Reference = new OpenApiReference
                                {
                                    Id = "oauth2", Type = ReferenceType.SecurityScheme
                                }
                            },
                            new List<string>()
                        }
                    };
                    c.AddSecurityRequirement(securityRequirement);

                });
        }

        public void Configure(WebApplicationPluginOptions options)
        {
            var app = options.WebApplication;
            var isResearchInstance = options.WebApplication.Environment.EnvironmentName.Equals("Research", StringComparison.OrdinalIgnoreCase);

            if (app.Environment.IsDevelopment() || app.Environment.IsEnvironment("Local") || isResearchInstance)
            {
                app.UseSwagger();
                if (!isResearchInstance)
                {
                    app.UseSwaggerUI(options =>
                    {
                        options.SwaggerEndpoint("/swagger/v1/swagger.json", "Prisma Doenet API");
                        options.OAuthClientId(app.Configuration.GetValue<string>("AzureAd:ClientId"));
                        options.OAuthUsePkce();
                    });

                }
                app.UseSwaggerUI();
            }

        }



    }
}