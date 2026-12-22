using System.Net.Http.Headers;
using Microsoft.AspNetCore.Mvc;
using PrismaApi.Application.Interfaces.Services;

namespace PrismaApi.Api.Controllers;

[Route("prisma-ai/{**path}")]
public sealed class PrismaAiApiController(
    IWebHostEnvironment environment,
    ILogger<PrismaAiApiController> logger) : PrismaBaseController
{
    [AcceptVerbs("GET", "POST")]
    public async Task<IActionResult> Forward(string? path, CancellationToken cancellationToken)
    {
        if (environment.IsEnvironment("Public") || environment.IsEnvironment("Research"))
        {
            return Problem(statusCode: StatusCodes.Status503ServiceUnavailable,
                title: "The Prisma Decision AI API is unavailable in this environment.");
        }

        var urlSegments = (path ?? "").Replace("%2F", "/", StringComparison.OrdinalIgnoreCase).Split('/');
        if (HasInvalidPathSegments(urlSegments))
        {
            return BadRequest("Invalid AI API path.");
        }

        var relativePath = string.Join("/", urlSegments) + Request.QueryString;
        using var content = HttpMethods.IsPost(Request.Method) ? new StreamContent(Request.Body) : null;
        if (content is not null && Request.ContentType is not null)
        {
            if (!MediaTypeHeaderValue.TryParse(Request.ContentType, out var contentType))
            {
                return BadRequest("Invalid Content-Type header.");
            }
            content.Headers.ContentType = contentType;
        }

        HttpResponseMessage downstreamApiResponse;
        try
        {
            var prismaAiApiService = HttpContext.RequestServices.GetRequiredService<IPrismaDecisionAiApiService>();
            downstreamApiResponse = await prismaAiApiService.SendAsync(
                new HttpMethod(Request.Method), relativePath, content, cancellationToken);
        }
        catch (HttpRequestException ex)
        {
            logger.LogError(ex, "The Prisma Decision AI API could not be reached.");
            return Problem(statusCode: StatusCodes.Status502BadGateway,
                title: "Unable to reach the Prisma Decision AI API.");
        }

        using (downstreamApiResponse)
        {
            Response.StatusCode = (int)downstreamApiResponse.StatusCode;
            Response.ContentType = downstreamApiResponse.Content.Headers.ContentType?.ToString();
            await downstreamApiResponse.Content.CopyToAsync(Response.Body, cancellationToken);
        }

        return new EmptyResult();
    }

    private static bool HasInvalidPathSegments(string[] segments) =>
        segments.Where((segment, index) => segment.Length == 0 && index < segments.Length - 1).Any() ||
        segments.Any(segment => segment is "." or ".." ||
            segment.Any(character => !char.IsAsciiLetterOrDigit(character) &&
                character is not ('-' or '.' or '~')));
}
