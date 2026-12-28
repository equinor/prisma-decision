using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations.Schema;
using PrismaApi.Domain.Constants;
using PrismaApi.Domain.Interfaces;

namespace PrismaApi.Domain.Entities;

public class Objective : AuditableEntity, IBaseEntity<Guid>, IEntityHandlingPolicy
{
    public required Guid Id { get; set; }
    public required Guid ProjectId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public int Ordering { get; set; }
    public Project? Project { get; set; }
    public ICollection<ObjectiveEdge> ChildEdges { get; set; } = new List<ObjectiveEdge>();
    public ICollection<ObjectiveEdge> ParentEdges { get; set; } = new List<ObjectiveEdge>();
    [NotMapped]
    public TransferBehavior IsTransferable => TransferBehavior.Transferable;
    public static void OnModelConfiguring(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Objective>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasOne(e => e.CreatedBy)
                .WithMany()
                .HasForeignKey(e => e.CreatedById)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(e => e.UpdatedBy)
                .WithMany()
                .HasForeignKey(e => e.UpdatedById)
                .OnDelete(DeleteBehavior.Restrict);
            entity.Property(e => e.Name).HasMaxLength(DomainConstants.MaxShortStringLength);
            entity.Property(e => e.Type).HasMaxLength(DomainConstants.MaxShortStringLength);
            entity.Property(e => e.Description).HasMaxLength(DomainConstants.MaxLongStringLength);

            entity.HasMany(e => e.ChildEdges)
                .WithOne(e => e.ParentObjective)
                .HasForeignKey(e => e.ParentObjectiveId)
                .OnDelete(DeleteBehavior.NoAction); // deleted in cleanup

            entity.HasMany(e => e.ParentEdges)
                .WithOne(e => e.ChildObjective)
                .HasForeignKey(e => e.ChildObjectiveId)
                .OnDelete(DeleteBehavior.NoAction); // deleted in cleanup
        });
    }
}
