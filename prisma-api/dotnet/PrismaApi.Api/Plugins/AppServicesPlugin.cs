using PrismaApi.Infrastructure.Interfaces;
using PrismaApi.Infrastructure.DiscreteTables;
using PrismaApi.Application.Interfaces.Repositories;
using PrismaApi.Application.Repositories;
using PrismaApi.Application.Interfaces.Services;
using PrismaApi.Application.Services;
using PrismaApi.Application.BackgroundServices;
using NexusLabs.Needlr.AspNet;

namespace PrismaApi.Api.Plugins
{
    internal sealed class AppServicesPlugin : IWebApplicationBuilderPlugin
    {
        public void Configure(WebApplicationBuilderPluginOptions options)
        {
            options.Builder.Services.AddScoped<IDiscreteTableRuleEventHandler, DiscreteTableRuleEventHandler>();
            options.Builder.Services.AddScoped<IIssueRepository, IssueRepository>();
            options.Builder.Services.AddScoped<INodeRepository, NodeRepository>();
            options.Builder.Services.AddScoped<INodeStyleRepository, NodeStyleRepository>();
            options.Builder.Services.AddScoped<IEdgeRepository, EdgeRepository>();
            options.Builder.Services.AddScoped<IDecisionRepository, DecisionRepository>();
            options.Builder.Services.AddScoped<IOptionRepository, OptionRepository>();
            options.Builder.Services.AddScoped<IOutcomeRepository, OutcomeRepository>();
            options.Builder.Services.AddScoped<IUncertaintyRepository, UncertaintyRepository>();
            options.Builder.Services.AddScoped<IUtilityRepository, UtilityRepository>();
            options.Builder.Services.AddScoped<IDiscreteProbabilityRepository, DiscreteProbabilityRepository>();
            options.Builder.Services.AddScoped<IDiscreteUtilityRepository, DiscreteUtilityRepository>();
            options.Builder.Services.AddScoped<IValueMetricRepository, ValueMetricRepository>();
            options.Builder.Services.AddScoped<IStrategyRepository, StrategyRepository>();
            options.Builder.Services.AddScoped<IObjectiveRepository, ObjectiveRepository>();
            options.Builder.Services.AddScoped<IProjectRoleRepository, ProjectRoleRepository>();
            options.Builder.Services.AddScoped<IProjectRepository, ProjectRepository>();
            options.Builder.Services.AddScoped<IUserRepository, UserRepository>();
            options.Builder.Services.AddScoped<IProjectDuplicationRepository, ProjectDuplicationRepository>();
            options.Builder.Services.AddScoped<IAssessmentRepository, AssessmentRepository>();
            options.Builder.Services.AddScoped<IDecisionQualityAssessmentRepository, DecisionQualityAssessmentRepository>();
            options.Builder.Services.AddScoped<IBoardNodeRepository, BoardNodeRepository>();
            options.Builder.Services.AddScoped<IBoardSheetRepository, BoardSheetRepository>();
            options.Builder.Services.AddScoped<IRestrictionTableRepository, RestrictionTableRepository>();
            options.Builder.Services.AddScoped<IRestrictionEntryRepository, RestrictionEntryRepository>();
            options.Builder.Services.AddScoped<IStakeholderMatrixEntryRepository, StakeholderMatrixEntryRepository>();

            options.Builder.Services.AddScoped<ITableRebuildingService, TableRebuildingService>();
            options.Builder.Services.AddScoped<IProjectService, ProjectService>();
            options.Builder.Services.AddScoped<IInfluenceDiagramService, InfluenceDiagramService>();
            options.Builder.Services.AddScoped<IIssueService, IssueService>();
            options.Builder.Services.AddScoped<INodeService, NodeService>();
            options.Builder.Services.AddScoped<INodeStyleService, NodeStyleService>();
            options.Builder.Services.AddScoped<IEdgeService, EdgeService>();
            options.Builder.Services.AddScoped<IDecisionService, DecisionService>();
            options.Builder.Services.AddScoped<IOptionService, OptionService>();
            options.Builder.Services.AddScoped<IOutcomeService, OutcomeService>();
            options.Builder.Services.AddScoped<IUncertaintyService, UncertaintyService>();
            options.Builder.Services.AddScoped<IUtilityService, UtilityService>();
            options.Builder.Services.AddScoped<IDiscreteProbabilityService, DiscreteProbabilityService>();
            options.Builder.Services.AddScoped<IDiscreteUtilityService, DiscreteUtilityService>();
            options.Builder.Services.AddScoped<IValueMetricService, ValueMetricService>();
            options.Builder.Services.AddScoped<IStrategyService, StrategyService>();
            options.Builder.Services.AddScoped<IObjectiveService, ObjectiveService>();
            options.Builder.Services.AddScoped<IObjectiveEdgeRepository, ObjectiveEdgeRepository>();
            options.Builder.Services.AddScoped<IObjectiveEdgeService, ObjectiveEdgeService>();
            options.Builder.Services.AddScoped<IProjectRoleService, ProjectRoleService>();
            options.Builder.Services.AddScoped<IBoardNodeService, BoardNodeService>();
            options.Builder.Services.AddScoped<IBoardSheetService, BoardSheetService>();
            options.Builder.Services.AddHostedService<TableCleanupService>();
            options.Builder.Services.AddScoped<IRestrictionTableService, RestrictionTableService>();
            options.Builder.Services.AddScoped<IRestrictionEntryService, RestrictionEntryService>();
            options.Builder.Services.AddScoped<IStakeholderMatrixEntryService, StakeholderMatrixEntryService>();

            var environment = options.Builder.Environment;
            if (environment.IsEnvironment("Public") || environment.IsEnvironment("Research"))
            {
                options.Builder.Services.AddScoped<IUserProvider, PublicUserService>();
            }
            else
            {
                options.Builder.Services.AddScoped<IUserProvider, InternalUserService>();
                if (!environment.IsEnvironment("Public") && !environment.IsEnvironment("Research"))
                {
                    options.Builder.Services.AddHostedService<UserQuotaResetBackgroundService>();
                }
            }
            options.Builder.Services.AddScoped<IUserService, UserService>();

            options.Builder.Services.AddScoped<IProjectDuplicationService, ProjectDuplicationService>();
            options.Builder.Services.AddScoped<IProjectImportService, ProjectImportService>();
            options.Builder.Services.AddScoped<IAssessmentService, AssessmentService>();
            options.Builder.Services.AddScoped<IDecisionQualityAssessmentService, DecisionQualityAssessmentService>();
            options.Builder.Services.AddHttpClient<IFastApiService, FastApiService>();
            options.Builder.Services.AddHttpClient<IGitHubApiTokenService, GitHubApiTokenService>();
            options.Builder.Services.AddHttpClient<IGitHubApiService, GitHubApiService>();


        }
    }
}