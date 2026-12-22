using Microsoft.AspNetCore.Http;
using PrismaApi.Application.Exceptions;
using PrismaApi.Application.Interfaces.Repositories;
using PrismaApi.Application.Interfaces.Services;
using PrismaApi.Application.Mapping;
using PrismaApi.Domain.Dtos;
using PrismaApi.Domain.Constants;

namespace PrismaApi.Application.Services;

public class UserService : IUserService
{
    private readonly IUserRepository _userRepository;
    private readonly IUserProvider _userProvider;

    public UserService(IUserRepository userRepository, IUserProvider userProvider)
    {
        _userRepository = userRepository;
        _userProvider = userProvider;
    }

    public async Task<List<UserOutgoingDto>> GetAllAsync()
    {
        var users = await _userRepository.GetAllAsync(withTracking: false);
        return users.ToOutgoingDtos();
    }

    public async Task<List<UserOutgoingDto>> GetByIdsAsync(IEnumerable<string> ids)
    {
        var users = await _userRepository.GetByIdsAsync(ids, withTracking: false);
        return users.ToOutgoingDtos();
    }

    public Task<UserOutgoingDto> GetOrCreateUserFromContextAsync(HttpContext context)
        => _userProvider.ResolveUserFromContextAsync(context);

    public Task<List<UserOutgoingDto>> SearchUsersAsync(string query)
        => _userProvider.SearchUsersAsync(query);

    public async Task<int?> GetQuotaAsync(string userId, CancellationToken ct = default)
    {
        var user = await _userRepository.GetByIdAsync(userId, withTracking: false, ct: ct)
            ?? throw new NotFoundException("User not found.");
        return user.Quota;
    }

    public async Task ResetQuotasAsync(CancellationToken ct = default)
    {
        var users = await _userRepository.GetAllAsync(
            filterPredicate: user => user.Id != DomainConstants.DeletedUserId, ct: ct);
        foreach (var user in users)
        {
            user.Quota = DomainConstants.DefaultUserQuota;
        }

        await _userRepository.UpdateRangeAsync(users, ct);
    }

    public async Task DeleteUserAsync(string userId, UserOutgoingDto user, CancellationToken ct = default)
    {
        // user is the user making the request, and only allows to delete itself.
        if (userId != user.Id)
        {
            throw new InvalidOperationException("Users can only delete themselves.");
        }
        await _userRepository.DeleteByIdsAsync([userId], ct: ct);
    }
}
