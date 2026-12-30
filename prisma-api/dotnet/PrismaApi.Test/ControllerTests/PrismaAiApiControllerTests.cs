using System.Net;
using System.Net.Sockets;
using System.Text;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Identity.Abstractions;
using PrismaApi.Api.Controllers;
using PrismaApi.Application.Interfaces.Services;
using PrismaApi.Application.Services;
using PrismaApi.Domain.Dtos;
using PrismaApi.Test.Configuration;
using PrismaApi.Test.Configuration.Schemas.IntegrationTest;
using PrismaApi.Test.Fixture;

namespace PrismaApi.Test.ControllerTests;

[Collection(nameof(PrismaCollection))]
public class PrismaAiApiControllerTests(PrismaApiFixture fixture) : PrismaApiControllerTestBase(fixture)
{
    [Theory]
    [InlineData("Development", "GET", "chat/opening-question?type=quick-start", null, "chat/opening-question?type=quick-start")]
    [InlineData("Development", "GET", "chat%2Fopening-question?type=quick-start", null, "chat/opening-question?type=quick-start")]
    [InlineData("Development", "GET", "chat%2fopening-question", null, "chat/opening-question")]
    [InlineData("Development", "POST", "chat/interview?lang=en", "{\"message\":\"hello\"}", "chat/interview?lang=en")]
    [InlineData("Public", "GET", "chat/opening-question?type=quick-start", null, "chat/opening-question?type=quick-start")]
    [InlineData("Public", "POST", "chat/interview?lang=en", "{\"message\":\"hello\"}", "chat/interview?lang=en")]
    public async Task Forward_PreservesRequestAndDownstreamResponse(
        string environment, string method, string path, string? body, string expectedPath)
    {
        var proxy = new RecordingProxy();
        using var factory = Fixture.ApiFactory.WithWebHostBuilder(builder =>
            builder.UseEnvironment(environment).ConfigureTestServices(services =>
            {
                services.RemoveAll<IPrismaDecisionAiApiService>();
                services.AddSingleton<IPrismaDecisionAiApiService>(proxy);
            }));
        using var client = factory.CreateClient();
        using var scope = Fixture.UserScope();
        using var request = new HttpRequestMessage(new HttpMethod(method), "prisma-ai/" + path);
        if (body is not null) request.Content = new StringContent(body, Encoding.UTF8, "application/json");
        TestClientScope.AddHeaders(request);

        using var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.UnprocessableEntity, response.StatusCode);
        Assert.Equal("application/json", response.Content.Headers.ContentType?.MediaType);
        Assert.Equal("{\"detail\":\"not ready\"}", await response.Content.ReadAsStringAsync());
        Assert.Equal(method, proxy.Method?.Method);
        Assert.Equal(expectedPath, proxy.Path);
        Assert.Equal(body, proxy.Body);
        if (body is not null) Assert.Equal("application/json; charset=utf-8", proxy.ContentType);
    }

    [Theory]
    [InlineData("GET")]
    [InlineData("POST")]
    public async Task Forward_ResearchEnvironment_ReturnsNotFoundWithoutCallingDownstream(string method)
    {
        var proxy = new RecordingProxy();
        using var factory = Fixture.ApiFactory.WithWebHostBuilder(builder =>
            builder.UseEnvironment("Research").ConfigureTestServices(services =>
            {
                services.AddAuthentication(IntegrationTestAuthDefaults.AuthenticationScheme);
                services.RemoveAll<IUserProvider>();
                services.AddScoped<IUserProvider, PublicUserService>();
                services.RemoveAll<IPrismaDecisionAiApiService>();
                services.AddSingleton<IPrismaDecisionAiApiService>(proxy);
            }));
        using var client = factory.CreateClient();
        using var scope = Fixture.UserScope();
        using var request = new HttpRequestMessage(new HttpMethod(method), "prisma-ai/chat/opening-question");
        TestClientScope.AddHeaders(request);

        using var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Null(proxy.Method);
    }

    [Fact]
    public async Task Forward_RejectsInvalidContentType()
    {
        var proxy = new RecordingProxy();
        using var factory = Fixture.ApiFactory.WithWebHostBuilder(builder =>
            builder.ConfigureTestServices(services =>
            {
                services.RemoveAll<IPrismaDecisionAiApiService>();
                services.AddSingleton<IPrismaDecisionAiApiService>(proxy);
            }));
        using var client = factory.CreateClient();
        using var scope = Fixture.UserScope();
        using var request = new HttpRequestMessage(HttpMethod.Post, "prisma-ai/chat/interview");
        request.Content = new ByteArrayContent(Encoding.UTF8.GetBytes("{}"));
        request.Content.Headers.TryAddWithoutValidation("Content-Type", "not-a-media-type");
        TestClientScope.AddHeaders(request);

        using var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Null(proxy.Method);
    }

    [Fact]
    public async Task Forward_RejectsUnauthenticatedRequests()
    {
        var proxy = new RecordingProxy();
        using var factory = Fixture.ApiFactory.WithWebHostBuilder(builder =>
            builder.ConfigureTestServices(services =>
            {
                services.RemoveAll<IPrismaDecisionAiApiService>();
                services.AddSingleton<IPrismaDecisionAiApiService>(proxy);
            }));
        using var client = factory.CreateClient();
        using var response = await client.GetAsync("prisma-ai/chat/opening-question");
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Null(proxy.Method);
    }

    [Theory]
    [InlineData("chat%5Cother")]
    [InlineData("%252e%252e/private")]
    [InlineData("%252f%252fevil.example/path")]
    [InlineData("%2F%2Fevil.example/path")]
    [InlineData("chat%2F..%2Fprivate")]
    [InlineData("https:%2F%2Fevil.example/path")]
    [InlineData("chat//other")]
    public async Task Forward_RejectsUnsafePaths(string path)
    {
        var proxy = new RecordingProxy();
        using var factory = Fixture.ApiFactory.WithWebHostBuilder(builder =>
            builder.ConfigureTestServices(services =>
            {
                services.RemoveAll<IPrismaDecisionAiApiService>();
                services.AddSingleton<IPrismaDecisionAiApiService>(proxy);
            }));
        using var client = factory.CreateClient();
        using var scope = Fixture.UserScope();
        using var request = new HttpRequestMessage(HttpMethod.Get, "prisma-ai/" + path);
        TestClientScope.AddHeaders(request);
        using var response = await client.SendAsync(request);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Null(proxy.Method);
    }

    [Theory]
    [InlineData(".")]
    [InlineData("../private")]
    [InlineData("/external")]
    [InlineData("chat/%2e%2e/private")]
    public async Task Forward_RejectsUnsafeDecodedRouteValues(string path)
    {
        var environment = Fixture.ApiFactory.Services.GetRequiredService<IWebHostEnvironment>();
        var controller = new PrismaAiApiController(environment, NullLogger<PrismaAiApiController>.Instance)
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
        };
        var result = await controller.Forward(path, CancellationToken.None);
        Assert.IsType<BadRequestObjectResult>(result);
    }

    [Theory]
    [InlineData("GET", 302)]
    [InlineData("POST", 307)]
    [InlineData("POST", 308)]
    public async Task AiDownstreamClient_DoesNotFollowRedirects(string method, int statusCode)
    {
        var source = new TcpListener(IPAddress.Loopback, 0);
        var target = new TcpListener(IPAddress.Loopback, 0);
        source.Start();
        target.Start();
        using var cancellation = new CancellationTokenSource(TimeSpan.FromSeconds(30));
        try
        {
            var sourcePort = ((IPEndPoint)source.LocalEndpoint).Port;
            var targetPort = ((IPEndPoint)target.LocalEndpoint).Port;
            var sourceResponse = $"HTTP/1.1 {statusCode} Redirect\r\nLocation: http://127.0.0.1:{targetPort}/private\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
            var sourceTask = RespondOnceAsync(source, sourceResponse, cancellation.Token);
            var targetTask = RespondOnceAsync(target, "HTTP/1.1 200 OK\r\nContent-Length: 0\r\nConnection: close\r\n\r\n", cancellation.Token);

            using var factory = Fixture.ApiFactory.WithWebHostBuilder(builder =>
                builder.ConfigureTestServices(services =>
                    services.Configure<DownstreamApiOptions>(PrismaDecisionAiApiService.ServiceName, options =>
                    {
                        options.BaseUrl = $"http://127.0.0.1:{sourcePort}/";
                        options.Scopes = [];
                    })));
            using var scope = factory.Services.CreateScope();
            var service = scope.ServiceProvider.GetRequiredService<IPrismaDecisionAiApiService>();
            using var content = method == "POST" ? new StringContent("test request body", Encoding.ASCII) : null;
            using var response = await service.SendAsync(new HttpMethod(method), "redirect", content, cancellation.Token);
            await sourceTask;
            cancellation.Cancel();
            var targetReached = await targetTask;

            Assert.Equal((HttpStatusCode)statusCode, response.StatusCode);
            Assert.False(targetReached);
        }
        finally
        {
            source.Stop();
            target.Stop();
        }
    }

    [Theory]
    [InlineData("mtls_pop")]
    [InlineData("MTLS_POP")]
    public async Task AiDownstreamClient_RejectsMtlsTokenBinding(string protocolScheme)
    {
        var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        using var cancellation = new CancellationTokenSource(TimeSpan.FromSeconds(30));
        var requestTask = RespondOnceAsync(listener, "HTTP/1.1 200 OK\r\nContent-Length: 0\r\nConnection: close\r\n\r\n", cancellation.Token);
        try
        {
            var port = ((IPEndPoint)listener.LocalEndpoint).Port;
            using var factory = Fixture.ApiFactory.WithWebHostBuilder(builder =>
                builder.ConfigureTestServices(services =>
                    services.Configure<DownstreamApiOptions>(PrismaDecisionAiApiService.ServiceName, options =>
                    {
                        options.BaseUrl = $"http://127.0.0.1:{port}/";
                        options.Scopes = [];
                        options.ProtocolScheme = protocolScheme;
                    })));
            using var scope = factory.Services.CreateScope();
            var service = scope.ServiceProvider.GetRequiredService<IPrismaDecisionAiApiService>();

            var exception = await Assert.ThrowsAsync<InvalidOperationException>(() =>
                service.SendAsync(HttpMethod.Get, "redirect", null, cancellation.Token));

            Assert.Contains("does not support mTLS-bound tokens", exception.Message);
            cancellation.Cancel();
            Assert.False(await requestTask);
        }
        finally
        {
            cancellation.Cancel();
            listener.Stop();
        }
    }

    private static async Task<bool> RespondOnceAsync(TcpListener listener, string response, CancellationToken cancellationToken)
    {
        try
        {
            using var client = await listener.AcceptTcpClientAsync(cancellationToken);
            using var stream = client.GetStream();
            using var reader = new StreamReader(stream, Encoding.ASCII, leaveOpen: true);
            var contentLength = 0;
            string? line;
            while (!string.IsNullOrEmpty(line = await reader.ReadLineAsync(cancellationToken)))
            {
                if (line.StartsWith("Content-Length:", StringComparison.OrdinalIgnoreCase))
                    contentLength = int.Parse(line["Content-Length:".Length..].Trim());
            }
            if (contentLength > 0)
            {
                var body = new char[contentLength];
                if (await reader.ReadBlockAsync(body, cancellationToken) != contentLength)
                    throw new InvalidDataException("Incomplete request body.");
            }
            await stream.WriteAsync(Encoding.ASCII.GetBytes(response), cancellationToken);
            return true;
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            return false;
        }
    }

    private sealed class RecordingProxy : IPrismaDecisionAiApiService
    {
        public HttpMethod? Method { get; private set; }
        public string? Path { get; private set; }
        public string? Body { get; private set; }
        public string? ContentType { get; private set; }

        public Task<GitHubIssueDuplicateCheckResultDto> CheckIssueDuplicatesAsync(
            GitHubIssueIncomingDto issue,
            IReadOnlyCollection<GitHubIssueOutgoingDto> existingIssues,
            CancellationToken ct = default) =>
            throw new NotSupportedException();

        public async Task<HttpResponseMessage> SendAsync(
            HttpMethod method, string relativePath, HttpContent? content, CancellationToken cancellationToken)
        {
            Method = method;
            Path = relativePath;
            Body = content is null ? null : await content.ReadAsStringAsync(cancellationToken);
            ContentType = content?.Headers.ContentType?.ToString();
            return new HttpResponseMessage(HttpStatusCode.UnprocessableEntity)
            {
                Content = new StringContent("{\"detail\":\"not ready\"}", Encoding.UTF8, "application/json")
            };
        }
    }
}
