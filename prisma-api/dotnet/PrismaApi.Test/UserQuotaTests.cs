using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using PrismaApi.Application.BackgroundServices;
using PrismaApi.Application.Repositories;
using PrismaApi.Application.Services;
using PrismaApi.Domain.Constants;
using PrismaApi.Domain.Dtos;
using PrismaApi.Domain.Entities;
using PrismaApi.Infrastructure.Caching;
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

    private static async Task<AppDbContext> CreateDbAsync(MemoryCache cache)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlite("Data Source=:memory:")
            .Options;
        var db = new AppDbContext(options, cache, new AppDbContextOptions());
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
        await using var db = await CreateDbAsync(cache);
        db.Users.Add(new User { Id = "internal", Name = "Internal", Quota = 42 });
        db.Users.Add(new User { Id = "other", Name = "Other", Quota = null });
        var unchanged = new User { Id = "unchanged", Name = "Unchanged", Quota = 1000 };
        db.Users.Add(unchanged);
        await db.SaveChangesAsync();
        var unchangedTimestamp = unchanged.UpdatedAt;
        var changedCacheKey = new CacheItem { CacheKey = CacheKeys.GetUserKey("internal") };
        var unchangedCacheKey = new CacheItem { CacheKey = CacheKeys.GetUserKey("unchanged") };
        cache.AddCacheItem(changedCacheKey, TimeSpan.FromMinutes(1), "changed");
        cache.AddCacheItem(unchangedCacheKey, TimeSpan.FromMinutes(1), "unchanged");
        var repository = new UserRepository(db);
        var service = new UserService(repository, new PublicUserService(repository, cache));

        await service.ResetQuotasAsync();
        Assert.False(cache.TryGetValue(changedCacheKey.CacheKey, out _));
        Assert.True(cache.TryGetValue(unchangedCacheKey.CacheKey, out _));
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

        await Assert.ThrowsAsync<DbUpdateException>(() => service.ResetQuotasAsync());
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
