using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations.Schema;
using PrismaApi.Domain.Interfaces;

namespace PrismaApi.Domain.Entities;

/// <summary>Connects a parent objective to a child objective that supports it, on the level directly below.</summary>
public class ObjectiveEdge : BaseEntity, IBaseEntity<Guid>, IEntityHandlingPolicy
{
    public required Guid Id { get; set; }
    public required Guid ProjectId { get; set; }
    public required Guid ParentObjectiveId { get; set; }
    public required Guid ChildObjectiveId { get; set; }

    public Project? Project { get; set; }
    public Objective? ParentObjective { get; set; }
    public Objective? ChildObjective { get; set; }
    [NotMapped]
    public TransferBehavior IsTransferable => TransferBehavior.Transferable;
    public static void OnModelConfiguring(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<ObjectiveEdge>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => new { e.ParentObjectiveId, e.ChildObjectiveId }).IsUnique();
        });
    }
}
