using NexusLabs.Needlr.AspNet;
using PrismaApi.Infrastructure.Context;
using Microsoft.EntityFrameworkCore;

namespace PrismaApi.Api.Plugins
{
    internal sealed class DbPlugin : IWebApplicationBuilderPlugin, IWebApplicationPlugin
    {
        public void Configure(WebApplicationBuilderPluginOptions options)
        {
            options.Builder.Services.AddSingleton<AppDbContextOptions>(serviceProvider =>
            {
                var environmentName = options.Builder.Environment.EnvironmentName;
                return new AppDbContextOptions
                {
                    IsPublicInstance = environmentName.Equals("Public", StringComparison.OrdinalIgnoreCase),
                    IsResearchInstance = environmentName.Equals("Research", StringComparison.OrdinalIgnoreCase)
                };
            });

            options.Builder.Services.AddDbContext<AppDbContext>((serviceProvider, dbOptions) =>
            {
                var sqliteConnectionString = options.Builder.Configuration.GetConnectionString("SqliteConnection");

                if (!string.IsNullOrEmpty(sqliteConnectionString))
                {
                    dbOptions.UseSqlite(sqliteConnectionString,
                        x => x.MigrationsAssembly("SqliteMigrations"));
                }
                else
                {
                    dbOptions.UseSqlServer(options.Builder.Configuration.GetConnectionString("DefaultConnection"),
                        x => x.MigrationsAssembly("SqlServerMigrations"));
                }
            });
        }

        public void Configure(WebApplicationPluginOptions options)
        {
            var app = options.WebApplication;
            using (var scope = app.Services.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
                db.Database.Migrate();
            }
        }
    }
}