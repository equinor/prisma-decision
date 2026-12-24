using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations.Schema;
using PrismaApi.Domain.Interfaces;
using PrismaApi.Domain.Constants;

namespace PrismaApi.Domain.Entities;

public class DiscreteUtility : BaseEntity, IBaseEntity<Guid>, IEntityHandlingPolicy
{
    public required Guid Id { get; set; }
    public required Guid UtilityId { get; set; }
    public required Guid ProjectId { get; set; }
    public DiscreteRowData Data { get; set; } = new();
    [NotMapped]
    public Guid ValueMetricId
    {
        get => Data.Values.Keys.FirstOrDefault();
        set => _legacyValueMetricId = value;
    }
    [NotMapped]
    public double? UtilityValue
    {
        get => Data.Values.GetValueOrDefault(ValueMetricId);
        set
        {
            if (value is not null)
            {
                Data.Values[
                    _legacyValueMetricId == Guid.Empty
                        ? DomainConstants.DefaultValueMetricId
                        : _legacyValueMetricId] = value.Value;
            }
        }
    }
    private Guid _legacyValueMetricId;

    public Utility? Utility { get; set; }
    public Project? Project { get; set; }

    [NotMapped]
    public TransferBehavior IsTransferable => TransferBehavior.Transferable;
    public static void OnModelConfiguring(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<DiscreteUtility>(entity =>
        {
            entity.ToTable("DiscreteUtilityRows");
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => e.UtilityId);
            entity.HasIndex(e => e.ProjectId);
            var dataProperty = entity.Property(e => e.Data)
                .HasConversion(
                    data => DiscreteRowData.Serialize(data),
                    json => DiscreteRowData.Deserialize(json));
            dataProperty.Metadata.SetValueComparer(DiscreteRowData.Comparer);

            entity.HasOne(e => e.Project)
                .WithMany()
                .HasForeignKey(e => e.ProjectId)
                .OnDelete(DeleteBehavior.NoAction); // Cascade path already exists via Projects -> Issues -> Utilities -> DiscreteUtilities

            entity.HasOne(e => e.Utility)
                .WithMany(e => e.DiscreteUtilities)
                .HasForeignKey(e => e.UtilityId)
                .OnDelete(DeleteBehavior.Cascade);
        });
    }
}
