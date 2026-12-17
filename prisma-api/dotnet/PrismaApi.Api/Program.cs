using NexusLabs.Needlr.AspNet;
using NexusLabs.Needlr.Injection.SourceGen;
using NexusLabs.Needlr.Injection;
namespace PrismaApi.Api;

public class Program
{
    public static void Main(string[] args)
    {
        var webApplication = new Syringe()
                            .UsingSourceGen()
                            .ForWebApplication()
                            .UsingOptions(() => CreateWebApplicationOptions.Default.UsingCliArgs(args))
                            .BuildWebApplication();
        webApplication.Run();

    }
}
