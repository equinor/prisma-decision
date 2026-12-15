using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations.Schema;
using PrismaApi.Domain.Interfaces;

namespace PrismaApi.Domain.Entities;

public class DiscreteProbability : BaseEntity, IBaseEntity<Guid>, IEntityHandlingPolicy
{
    public required Guid Id { get; set; }
    public required Guid UncertaintyId { get; set; }
    public required Guid ProjectId { get; set; }
    public DiscreteRowData Data { get; set; } = new();
    [NotMapped]
    public Guid OutcomeId
    {
        get => Data.Values.Keys.FirstOrDefault();
        set => _legacyOutcomeId = value;
    }
    [NotMapped]
    public double? Probability
    {
        get => Data.Values.GetValueOrDefault(OutcomeId);
        set
        {
            if (value is not null && _legacyOutcomeId != Guid.Empty)
            {
                Data.Values[_legacyOutcomeId] = value.Value;
            }
        }
    }
    private Guid _legacyOutcomeId;

    public Uncertainty? Uncertainty { get; set; }
    public Project? Project { get; set; }

    [NotMapped]
    public TransferBehavior IsTransferable => TransferBehavior.NotTransferable;
    public static void OnModelConfiguring(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<DiscreteProbability>(entity =>
        {
            entity.ToTable("DiscreteProbabilityRows");
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => e.UncertaintyId);
            entity.HasIndex(e => e.ProjectId);
            var dataProperty = entity.Property(e => e.Data)
                .HasConversion(
                    data => DiscreteRowData.Serialize(data),
                    json => DiscreteRowData.Deserialize(json));
            dataProperty.Metadata.SetValueComparer(DiscreteRowData.Comparer);

            entity.HasOne(e => e.Project)
                .WithMany()
                .HasForeignKey(e => e.ProjectId)
                .OnDelete(DeleteBehavior.NoAction); // Cascade path already exists via Projects -> Issues -> Uncertainties -> Outcomes -> DiscreteProbabilities

            entity.HasOne(e => e.Uncertainty)
                .WithMany(e => e.DiscreteProbabilities)
                .HasForeignKey(e => e.UncertaintyId)
                .OnDelete(DeleteBehavior.Cascade);
        });
    }
}
