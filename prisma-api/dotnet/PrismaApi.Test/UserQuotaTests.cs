using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Caching.Memory;
using PrismaApi.Application.BackgroundServices;
using PrismaApi.Application.Repositories;
using PrismaApi.Application.Services;
using PrismaApi.Domain.Constants;
using PrismaApi.Domain.Dtos;
using PrismaApi.Domain.Entities;
using PrismaApi.Infrastructure.Context;

namespace PrismaApi.Test;

public class UserQuotaTests
{
    [Theory]
    [InlineData("2026-12-31T23:59:59Z", "2027-01-01T00:00:00Z")]
    [InlineData("2028-02-29T12:00:00Z", "2028-03-01T00:00:00Z")]
    [InlineData("2027-02-01T00:30:00+01:00", "2027-02-01T00:00:00Z")]
    [InlineData("2027-02-01T00:00:00Z", "2027-03-01T00:00:00Z")]
    public void NextReset_IsFirstDayOfNextUtcMonth(string now, string expected)
    {
        Assert.Equal(DateTimeOffset.Parse(expected), UserQuotaResetBackgroundService.GetNextResetUtc(DateTimeOffset.Parse(now), TimeZoneInfo.Utc));
    }

    private static async Task<AppDbContext> CreateDbAsync(MemoryCache cache, List<string>? commands = null)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>().UseSqlite("Data Source=:memory:");
        if (commands != null)
        {
            options.LogTo(commands.Add, [RelationalEventId.CommandExecuted]);
        }
        var db = new AppDbContext(options.Options, cache, new AppDbContextOptions());
        await db.Database.OpenConnectionAsync();
        await db.Database.EnsureCreatedAsync();
        return db;
    }

    [Fact]
    public async Task NewInternalUser_GetsInitialQuota_WithoutAssigningOneToPublicUsers()
    {
        using var cache = new MemoryCache(new MemoryCacheOptions());
        await using var db = await CreateDbAsync(cache);
        var repository = new UserRepository(db);

        var internalUser = await repository.GetOrAddByIdAsync(new UserIncomingDto { Id = "internal", Name = "Internal" });
        var publicUser = await repository.GetOrAddByUserNameAsync(new UserIncomingDto { Id = "public", Name = "Public" });

        db.ChangeTracker.Clear();
        Assert.Equal(1000, (await db.Users.FindAsync(internalUser.Id))!.Quota);
        Assert.Null((await db.Users.FindAsync(publicUser.Id))!.Quota);
    }

    [Fact]
    public async Task Reset_UpdatesUsersButNotDeletedUser()
    {
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var commands = new List<string>();
        await using var db = await CreateDbAsync(cache, commands);
        db.Users.Add(new User { Id = "internal", Name = "Internal", Quota = 42 });
        db.Users.Add(new User { Id = "other", Name = "Other", Quota = null });
        var unchanged = new User { Id = "unchanged", Name = "Unchanged", Quota = 1000 };
        db.Users.Add(unchanged);
        await db.SaveChangesAsync();
        var unchangedTimestamp = unchanged.UpdatedAt;
        commands.Clear();
        var repository = new UserRepository(db);
        var service = new UserService(repository, new PublicUserService(repository, cache));

        await service.ResetQuotasAsync();
        Assert.Single(commands);
        Assert.Contains("UPDATE", commands[0], StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("JOIN", commands[0], StringComparison.OrdinalIgnoreCase);
        Assert.Equal(1000, (await db.Users.AsNoTracking().SingleAsync(user => user.Id == "internal")).Quota);
        Assert.Equal(1000, (await db.Users.AsNoTracking().SingleAsync(user => user.Id == "other")).Quota);
        Assert.Equal(unchangedTimestamp, (await db.Users.AsNoTracking().SingleAsync(user => user.Id == "unchanged")).UpdatedAt);
        Assert.Null((await db.Users.AsNoTracking().SingleAsync(user => user.Id == DomainConstants.DeletedUserId)).Quota);
    }

    [Fact]
    public async Task Reset_ReportsDatabaseFailure()
    {
        using var cache = new MemoryCache(new MemoryCacheOptions());
        await using var db = await CreateDbAsync(cache);
        db.Users.Add(new User { Id = "internal", Name = "Internal", Quota = 42 });
        await db.SaveChangesAsync();
        var repository = new UserRepository(db);
        var service = new UserService(repository, new PublicUserService(repository, cache));
        await db.Database.ExecuteSqlRawAsync(
            "CREATE TRIGGER FailQuotaReset BEFORE UPDATE ON Users BEGIN SELECT RAISE(FAIL, 'test failure'); END;");

        await Assert.ThrowsAsync<Microsoft.Data.Sqlite.SqliteException>(() => service.ResetQuotasAsync());
        await db.Database.ExecuteSqlRawAsync("DROP TRIGGER FailQuotaReset;");
        await service.ResetQuotasAsync();
        Assert.Equal(1000, (await db.Users.AsNoTracking().SingleAsync(user => user.Id == "internal")).Quota);
    }

    [Fact]
    public async Task UpdateRange_PersistsQuotaForSelectedUser()
    {
        using var cache = new MemoryCache(new MemoryCacheOptions());
        await using var db = await CreateDbAsync(cache);
        db.Users.AddRange(
            new User { Id = "first", Name = "First", Quota = 100 },
            new User { Id = "second", Name = "Second", Quota = 200 });
        await db.SaveChangesAsync();
        db.ChangeTracker.Clear();

        await new UserRepository(db).UpdateRangeAsync([new User { Id = "first", Name = "First", Quota = 300 }]);

        var users = await db.Users.AsNoTracking().Where(user => user.Id != DomainConstants.DeletedUserId).OrderBy(user => user.Id).ToListAsync();
        Assert.Equal(("First", 300), (users[0].Name, users[0].Quota));
        Assert.Equal(("Second", 200), (users[1].Name, users[1].Quota));
    }
}
