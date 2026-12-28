using System.Net;
using PrismaApi.Domain.Constants;
using PrismaApi.Domain.Dtos;
using PrismaApi.Test.Configuration.Extensions;
using PrismaApi.Test.Configuration.Http;
using PrismaApi.Test.Fixture;

namespace PrismaApi.Test.ControllerTests;

[Collection(nameof(PrismaCollection))]
public class ObjectiveEdgesControllerTests : PrismaApiControllerTestBase
{
    private readonly PrismaApiFixture _fixture;

    public ObjectiveEdgesControllerTests(PrismaApiFixture fixture) : base(fixture)
    {
        _fixture = fixture;
    }

    private HttpClient Client => _fixture.ApiFactory.CreateClient();

    private async Task<ObjectiveOutgoingDto> CreateObjectiveAsync(ObjectiveType type)
    {
        var payload = new List<ObjectiveIncomingDto>
        {
            new()
            {
                Id = Guid.NewGuid(),
                ProjectId = _fixture.TestArgs.TestProjectId,
                Name = $"{type} objective",
                Description = $"{type} objective description",
                Type = type.ToString()
            }
        };
        var response = await Client.TestClientPostAsync<List<ObjectiveOutgoingDto>>("objectives", payload);
        Assert.Equal(HttpStatusCode.OK, response.Response.StatusCode);
        return response.Value[0];
    }

    private Task<TestClientHttpResponse<List<ObjectiveEdgeOutgoingDto>>> CreateEdgeAsync(ObjectiveOutgoingDto parent, ObjectiveOutgoingDto child)
    {
        var payload = new List<ObjectiveEdgeIncomingDto>
        {
            new()
            {
                Id = Guid.NewGuid(),
                ProjectId = _fixture.TestArgs.TestProjectId,
                ParentObjectiveId = parent.Id,
                ChildObjectiveId = child.Id
            }
        };
        return Client.TestClientPostAsync<List<ObjectiveEdgeOutgoingDto>>("objective-edges", payload);
    }

    private async Task<List<ObjectiveEdgeOutgoingDto>> GetProjectEdgesAsync()
    {
        var response = await Client.TestClientGetAsync<List<ObjectiveEdgeOutgoingDto>>($"projects/{_fixture.TestArgs.TestProjectId}/objective-edges");
        Assert.Equal(HttpStatusCode.OK, response.Response.StatusCode);
        return response.Value;
    }

    [Theory]
    [InlineData(ObjectiveType.Strategic, ObjectiveType.Fundamental)]
    [InlineData(ObjectiveType.Fundamental, ObjectiveType.Mean)]
    public async Task CreateObjectiveEdge_NeighbouringLevels_ReturnsEdge(ObjectiveType parentType, ObjectiveType childType)
    {
        using var scope = _fixture.UserScope();
        var parent = await CreateObjectiveAsync(parentType);
        var child = await CreateObjectiveAsync(childType);

        var response = await CreateEdgeAsync(parent, child);

        Assert.Equal(HttpStatusCode.OK, response.Response.StatusCode);
        var edge = Assert.Single(response.Value);
        Assert.Equal(parent.Id, edge.ParentObjectiveId);
        Assert.Equal(child.Id, edge.ChildObjectiveId);
        Assert.Contains(await GetProjectEdgesAsync(), l => l.Id == edge.Id);
    }

    [Theory]
    [InlineData(ObjectiveType.Strategic, ObjectiveType.Mean)]
    [InlineData(ObjectiveType.Fundamental, ObjectiveType.Strategic)]
    [InlineData(ObjectiveType.Fundamental, ObjectiveType.Fundamental)]
    public async Task CreateObjectiveEdge_NotNeighbouringLevels_ReturnsBadRequest(ObjectiveType parentType, ObjectiveType childType)
    {
        using var scope = _fixture.UserScope();
        var parent = await CreateObjectiveAsync(parentType);
        var child = await CreateObjectiveAsync(childType);

        var response = await CreateEdgeAsync(parent, child);

        Assert.Equal(HttpStatusCode.BadRequest, response.Response.StatusCode);
    }

    [Fact]
    public async Task CreateObjectiveEdge_AlreadyExists_ReturnsBadRequest()
    {
        using var scope = _fixture.UserScope();
        var parent = await CreateObjectiveAsync(ObjectiveType.Strategic);
        var child = await CreateObjectiveAsync(ObjectiveType.Fundamental);
        await CreateEdgeAsync(parent, child);

        var response = await CreateEdgeAsync(parent, child);

        Assert.Equal(HttpStatusCode.BadRequest, response.Response.StatusCode);
    }

    [Fact]
    public async Task CreateObjectiveEdgeWithoutAccess_ReturnsNotFound()
    {
        ObjectiveOutgoingDto parent;
        ObjectiveOutgoingDto child;
        using (_fixture.UserScope())
        {
            parent = await CreateObjectiveAsync(ObjectiveType.Strategic);
            child = await CreateObjectiveAsync(ObjectiveType.Fundamental);
        }

        using var scope = _fixture.SecondaryUserScope();
        var response = await CreateEdgeAsync(parent, child);

        Assert.Equal(HttpStatusCode.NotFound, response.Response.StatusCode);
    }

    [Fact]
    public async Task DeleteObjectiveEdge_RemovesEdge()
    {
        using var scope = _fixture.UserScope();
        var parent = await CreateObjectiveAsync(ObjectiveType.Strategic);
        var child = await CreateObjectiveAsync(ObjectiveType.Fundamental);
        var edge = (await CreateEdgeAsync(parent, child)).Value[0];

        var response = await Client.TestClientDeleteAsync<string>($"objective-edges/{edge.Id}");

        Assert.Equal(HttpStatusCode.NoContent, response.Response.StatusCode);
        Assert.DoesNotContain(await GetProjectEdgesAsync(), l => l.Id == edge.Id);
    }

    [Fact]
    public async Task DeleteObjective_RemovesItsEdges()
    {
        using var scope = _fixture.UserScope();
        var parent = await CreateObjectiveAsync(ObjectiveType.Strategic);
        var child = await CreateObjectiveAsync(ObjectiveType.Fundamental);
        var edge = (await CreateEdgeAsync(parent, child)).Value[0];

        var response = await Client.TestClientDeleteAsync<string>($"objectives/{child.Id}");

        Assert.Equal(HttpStatusCode.NoContent, response.Response.StatusCode);
        Assert.DoesNotContain(await GetProjectEdgesAsync(), l => l.Id == edge.Id);
    }

    [Fact]
    public async Task UpdateObjectiveType_RemovesItsEdges()
    {
        using var scope = _fixture.UserScope();
        var strategic = await CreateObjectiveAsync(ObjectiveType.Strategic);
        var fundamental = await CreateObjectiveAsync(ObjectiveType.Fundamental);
        var means = await CreateObjectiveAsync(ObjectiveType.Mean);
        var parentEdge = (await CreateEdgeAsync(strategic, fundamental)).Value[0];
        var childEdge = (await CreateEdgeAsync(fundamental, means)).Value[0];

        var payload = new List<ObjectiveIncomingDto>
        {
            new()
            {
                Id = fundamental.Id,
                ProjectId = fundamental.ProjectId,
                Name = fundamental.Name,
                Description = fundamental.Description,
                Type = ObjectiveType.Strategic.ToString()
            }
        };
        var response = await Client.TestClientPutAsync<List<ObjectiveOutgoingDto>>("objectives", payload);

        Assert.Equal(HttpStatusCode.OK, response.Response.StatusCode);
        var edges = await GetProjectEdgesAsync();
        Assert.DoesNotContain(edges, l => l.Id == parentEdge.Id || l.Id == childEdge.Id);
    }

    [Fact]
    public async Task UpdateObjectiveWithoutTypeChange_KeepsItsEdges()
    {
        using var scope = _fixture.UserScope();
        var parent = await CreateObjectiveAsync(ObjectiveType.Strategic);
        var child = await CreateObjectiveAsync(ObjectiveType.Fundamental);
        var edge = (await CreateEdgeAsync(parent, child)).Value[0];

        var payload = new List<ObjectiveIncomingDto>
        {
            new()
            {
                Id = child.Id,
                ProjectId = child.ProjectId,
                Name = "Renamed",
                Description = child.Description,
                Type = child.Type
            }
        };
        var response = await Client.TestClientPutAsync<List<ObjectiveOutgoingDto>>("objectives", payload);

        Assert.Equal(HttpStatusCode.OK, response.Response.StatusCode);
        Assert.Contains(await GetProjectEdgesAsync(), l => l.Id == edge.Id);
    }
}
