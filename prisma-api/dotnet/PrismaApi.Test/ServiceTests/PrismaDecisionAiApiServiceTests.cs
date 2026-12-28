using System.Net;
using System.Reflection;
using Microsoft.Identity.Abstractions;
using PrismaApi.Application.Services;

namespace PrismaApi.Test.ServiceTests;

public class PrismaDecisionAiApiServiceTests
{
    [Fact]
    public async Task SendAsync_UsesApplicationIdentityAndForwardsRequest()
    {
        var downstream = DispatchProxy.Create<IDownstreamApi, RecordingDownstreamApi>();
        var recorder = (RecordingDownstreamApi)downstream;
        var service = new PrismaDecisionAiApiService(downstream);
        using var content = new StringContent("{\"message\":\"hello\"}");
        using var cancellation = new CancellationTokenSource();

        using var response = await service.SendAsync(
            HttpMethod.Post, "chat/messages?type=test", content, cancellation.Token);

        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        Assert.Equal(PrismaDecisionAiApiService.ServiceName, recorder.ServiceName);
        Assert.Equal("POST", recorder.Options?.HttpMethod);
        Assert.Equal("chat/messages?type=test", recorder.Options?.RelativePath);
        Assert.Same(content, recorder.Content);
        Assert.Equal(cancellation.Token, recorder.CancellationToken);
    }

    public class RecordingDownstreamApi : DispatchProxy
    {
        public string? ServiceName { get; private set; }
        public DownstreamApiOptions? Options { get; private set; }
        public HttpContent? Content { get; private set; }
        public CancellationToken CancellationToken { get; private set; }

        protected override object? Invoke(MethodInfo? targetMethod, object?[]? args)
        {
            if (targetMethod?.Name != nameof(IDownstreamApi.CallApiForAppAsync) || args is null)
                throw new NotSupportedException();

            ServiceName = (string)args[0]!;
            Options = new DownstreamApiOptions();
            ((Action<DownstreamApiOptions>)args[1]!)(Options);
            Content = (HttpContent?)args[2];
            CancellationToken = (CancellationToken)args[3]!;
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.Accepted));
        }
    }
}
