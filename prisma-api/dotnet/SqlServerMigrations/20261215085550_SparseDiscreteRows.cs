using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PrismaApi.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class SparseDiscreteRows : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_DiscreteProbabilities_Outcomes_OutcomeId",
                table: "DiscreteProbabilities");

            migrationBuilder.DropForeignKey(
                name: "FK_DiscreteProbabilities_Projects_ProjectId",
                table: "DiscreteProbabilities");

            migrationBuilder.DropForeignKey(
                name: "FK_DiscreteProbabilities_Uncertainties_UncertaintyId",
                table: "DiscreteProbabilities");

            migrationBuilder.DropForeignKey(
                name: "FK_DiscreteUtilities_Projects_ProjectId",
                table: "DiscreteUtilities");

            migrationBuilder.DropForeignKey(
                name: "FK_DiscreteUtilities_Utilities_UtilityId",
                table: "DiscreteUtilities");

            migrationBuilder.DropForeignKey(
                name: "FK_DiscreteUtilities_ValueMetrics_ValueMetricId",
                table: "DiscreteUtilities");

            migrationBuilder.DropTable(
                name: "DiscreteProbabilityParentOptions");

            migrationBuilder.DropTable(
                name: "DiscreteProbabilityParentOutcomes");

            migrationBuilder.DropTable(
                name: "DiscreteUtilityParentOptions");

            migrationBuilder.DropTable(
                name: "DiscreteUtilityParentOutcomes");

            migrationBuilder.DropPrimaryKey(
                name: "PK_DiscreteUtilities",
                table: "DiscreteUtilities");

            migrationBuilder.DropIndex(
                name: "IX_DiscreteUtilities_ValueMetricId",
                table: "DiscreteUtilities");

            migrationBuilder.DropPrimaryKey(
                name: "PK_DiscreteProbabilities",
                table: "DiscreteProbabilities");

            migrationBuilder.DropIndex(
                name: "IX_DiscreteProbabilities_OutcomeId",
                table: "DiscreteProbabilities");

            migrationBuilder.DropColumn(
                name: "UtilityValue",
                table: "DiscreteUtilities");

            migrationBuilder.DropColumn(
                name: "ValueMetricId",
                table: "DiscreteUtilities");

            migrationBuilder.DropColumn(
                name: "OutcomeId",
                table: "DiscreteProbabilities");

            migrationBuilder.DropColumn(
                name: "Probability",
                table: "DiscreteProbabilities");

            migrationBuilder.RenameTable(
                name: "DiscreteUtilities",
                newName: "DiscreteUtilityRows");

            migrationBuilder.RenameTable(
                name: "DiscreteProbabilities",
                newName: "DiscreteProbabilityRows");

            migrationBuilder.RenameIndex(
                name: "IX_DiscreteUtilities_UtilityId",
                table: "DiscreteUtilityRows",
                newName: "IX_DiscreteUtilityRows_UtilityId");

            migrationBuilder.RenameIndex(
                name: "IX_DiscreteUtilities_ProjectId",
                table: "DiscreteUtilityRows",
                newName: "IX_DiscreteUtilityRows_ProjectId");

            migrationBuilder.RenameIndex(
                name: "IX_DiscreteProbabilities_UncertaintyId",
                table: "DiscreteProbabilityRows",
                newName: "IX_DiscreteProbabilityRows_UncertaintyId");

            migrationBuilder.RenameIndex(
                name: "IX_DiscreteProbabilities_ProjectId",
                table: "DiscreteProbabilityRows",
                newName: "IX_DiscreteProbabilityRows_ProjectId");

            migrationBuilder.AddColumn<string>(
                name: "Data",
                table: "DiscreteUtilityRows",
                type: "nvarchar(max)",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "Data",
                table: "DiscreteProbabilityRows",
                type: "nvarchar(max)",
                nullable: false,
                defaultValue: "");

            migrationBuilder.Sql("DELETE FROM [DiscreteProbabilityRows]");
            migrationBuilder.Sql("DELETE FROM [DiscreteUtilityRows]");

            migrationBuilder.AddPrimaryKey(
                name: "PK_DiscreteUtilityRows",
                table: "DiscreteUtilityRows",
                column: "Id");

            migrationBuilder.AddPrimaryKey(
                name: "PK_DiscreteProbabilityRows",
                table: "DiscreteProbabilityRows",
                column: "Id");

            migrationBuilder.AddForeignKey(
                name: "FK_DiscreteProbabilityRows_Projects_ProjectId",
                table: "DiscreteProbabilityRows",
                column: "ProjectId",
                principalTable: "Projects",
                principalColumn: "Id");

            migrationBuilder.AddForeignKey(
                name: "FK_DiscreteProbabilityRows_Uncertainties_UncertaintyId",
                table: "DiscreteProbabilityRows",
                column: "UncertaintyId",
                principalTable: "Uncertainties",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_DiscreteUtilityRows_Projects_ProjectId",
                table: "DiscreteUtilityRows",
                column: "ProjectId",
                principalTable: "Projects",
                principalColumn: "Id");

            migrationBuilder.AddForeignKey(
                name: "FK_DiscreteUtilityRows_Utilities_UtilityId",
                table: "DiscreteUtilityRows",
                column: "UtilityId",
                principalTable: "Utilities",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_DiscreteProbabilityRows_Projects_ProjectId",
                table: "DiscreteProbabilityRows");

            migrationBuilder.DropForeignKey(
                name: "FK_DiscreteProbabilityRows_Uncertainties_UncertaintyId",
                table: "DiscreteProbabilityRows");

            migrationBuilder.DropForeignKey(
                name: "FK_DiscreteUtilityRows_Projects_ProjectId",
                table: "DiscreteUtilityRows");

            migrationBuilder.DropForeignKey(
                name: "FK_DiscreteUtilityRows_Utilities_UtilityId",
                table: "DiscreteUtilityRows");

            migrationBuilder.DropPrimaryKey(
                name: "PK_DiscreteUtilityRows",
                table: "DiscreteUtilityRows");

            migrationBuilder.DropPrimaryKey(
                name: "PK_DiscreteProbabilityRows",
                table: "DiscreteProbabilityRows");

            migrationBuilder.DropColumn(
                name: "Data",
                table: "DiscreteUtilityRows");

            migrationBuilder.DropColumn(
                name: "Data",
                table: "DiscreteProbabilityRows");

            migrationBuilder.RenameTable(
                name: "DiscreteUtilityRows",
                newName: "DiscreteUtilities");

            migrationBuilder.RenameTable(
                name: "DiscreteProbabilityRows",
                newName: "DiscreteProbabilities");

            migrationBuilder.RenameIndex(
                name: "IX_DiscreteUtilityRows_UtilityId",
                table: "DiscreteUtilities",
                newName: "IX_DiscreteUtilities_UtilityId");

            migrationBuilder.RenameIndex(
                name: "IX_DiscreteUtilityRows_ProjectId",
                table: "DiscreteUtilities",
                newName: "IX_DiscreteUtilities_ProjectId");

            migrationBuilder.RenameIndex(
                name: "IX_DiscreteProbabilityRows_UncertaintyId",
                table: "DiscreteProbabilities",
                newName: "IX_DiscreteProbabilities_UncertaintyId");

            migrationBuilder.RenameIndex(
                name: "IX_DiscreteProbabilityRows_ProjectId",
                table: "DiscreteProbabilities",
                newName: "IX_DiscreteProbabilities_ProjectId");

            migrationBuilder.AddColumn<double>(
                name: "UtilityValue",
                table: "DiscreteUtilities",
                type: "float(53)",
                precision: 53,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "ValueMetricId",
                table: "DiscreteUtilities",
                type: "uniqueidentifier",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.AddColumn<Guid>(
                name: "OutcomeId",
                table: "DiscreteProbabilities",
                type: "uniqueidentifier",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.AddColumn<double>(
                name: "Probability",
                table: "DiscreteProbabilities",
                type: "float(53)",
                precision: 53,
                nullable: true);

            migrationBuilder.AddPrimaryKey(
                name: "PK_DiscreteUtilities",
                table: "DiscreteUtilities",
                column: "Id");

            migrationBuilder.AddPrimaryKey(
                name: "PK_DiscreteProbabilities",
                table: "DiscreteProbabilities",
                column: "Id");

            migrationBuilder.CreateTable(
                name: "DiscreteProbabilityParentOptions",
                columns: table => new
                {
                    DiscreteProbabilityId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ParentOptionId = table.Column<Guid>(type: "uniqueidentifier", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DiscreteProbabilityParentOptions", x => new { x.DiscreteProbabilityId, x.ParentOptionId });
                    table.ForeignKey(
                        name: "FK_DiscreteProbabilityParentOptions_DiscreteProbabilities_DiscreteProbabilityId",
                        column: x => x.DiscreteProbabilityId,
                        principalTable: "DiscreteProbabilities",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_DiscreteProbabilityParentOptions_Options_ParentOptionId",
                        column: x => x.ParentOptionId,
                        principalTable: "Options",
                        principalColumn: "Id");
                });

            migrationBuilder.CreateTable(
                name: "DiscreteProbabilityParentOutcomes",
                columns: table => new
                {
                    DiscreteProbabilityId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ParentOutcomeId = table.Column<Guid>(type: "uniqueidentifier", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DiscreteProbabilityParentOutcomes", x => new { x.DiscreteProbabilityId, x.ParentOutcomeId });
                    table.ForeignKey(
                        name: "FK_DiscreteProbabilityParentOutcomes_DiscreteProbabilities_DiscreteProbabilityId",
                        column: x => x.DiscreteProbabilityId,
                        principalTable: "DiscreteProbabilities",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_DiscreteProbabilityParentOutcomes_Outcomes_ParentOutcomeId",
                        column: x => x.ParentOutcomeId,
                        principalTable: "Outcomes",
                        principalColumn: "Id");
                });

            migrationBuilder.CreateTable(
                name: "DiscreteUtilityParentOptions",
                columns: table => new
                {
                    DiscreteUtilityId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ParentOptionId = table.Column<Guid>(type: "uniqueidentifier", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DiscreteUtilityParentOptions", x => new { x.DiscreteUtilityId, x.ParentOptionId });
                    table.ForeignKey(
                        name: "FK_DiscreteUtilityParentOptions_DiscreteUtilities_DiscreteUtilityId",
                        column: x => x.DiscreteUtilityId,
                        principalTable: "DiscreteUtilities",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_DiscreteUtilityParentOptions_Options_ParentOptionId",
                        column: x => x.ParentOptionId,
                        principalTable: "Options",
                        principalColumn: "Id");
                });

            migrationBuilder.CreateTable(
                name: "DiscreteUtilityParentOutcomes",
                columns: table => new
                {
                    DiscreteUtilityId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ParentOutcomeId = table.Column<Guid>(type: "uniqueidentifier", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DiscreteUtilityParentOutcomes", x => new { x.DiscreteUtilityId, x.ParentOutcomeId });
                    table.ForeignKey(
                        name: "FK_DiscreteUtilityParentOutcomes_DiscreteUtilities_DiscreteUtilityId",
                        column: x => x.DiscreteUtilityId,
                        principalTable: "DiscreteUtilities",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_DiscreteUtilityParentOutcomes_Outcomes_ParentOutcomeId",
                        column: x => x.ParentOutcomeId,
                        principalTable: "Outcomes",
                        principalColumn: "Id");
                });

            migrationBuilder.CreateIndex(
                name: "IX_DiscreteUtilities_ValueMetricId",
                table: "DiscreteUtilities",
                column: "ValueMetricId");

            migrationBuilder.CreateIndex(
                name: "IX_DiscreteProbabilities_OutcomeId",
                table: "DiscreteProbabilities",
                column: "OutcomeId");

            migrationBuilder.CreateIndex(
                name: "IX_DiscreteProbabilityParentOptions_ParentOptionId",
                table: "DiscreteProbabilityParentOptions",
                column: "ParentOptionId");

            migrationBuilder.CreateIndex(
                name: "IX_DiscreteProbabilityParentOutcomes_ParentOutcomeId",
                table: "DiscreteProbabilityParentOutcomes",
                column: "ParentOutcomeId");

            migrationBuilder.CreateIndex(
                name: "IX_DiscreteUtilityParentOptions_ParentOptionId",
                table: "DiscreteUtilityParentOptions",
                column: "ParentOptionId");

            migrationBuilder.CreateIndex(
                name: "IX_DiscreteUtilityParentOutcomes_ParentOutcomeId",
                table: "DiscreteUtilityParentOutcomes",
                column: "ParentOutcomeId");

            migrationBuilder.AddForeignKey(
                name: "FK_DiscreteProbabilities_Outcomes_OutcomeId",
                table: "DiscreteProbabilities",
                column: "OutcomeId",
                principalTable: "Outcomes",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_DiscreteProbabilities_Projects_ProjectId",
                table: "DiscreteProbabilities",
                column: "ProjectId",
                principalTable: "Projects",
                principalColumn: "Id");

            migrationBuilder.AddForeignKey(
                name: "FK_DiscreteProbabilities_Uncertainties_UncertaintyId",
                table: "DiscreteProbabilities",
                column: "UncertaintyId",
                principalTable: "Uncertainties",
                principalColumn: "Id");

            migrationBuilder.AddForeignKey(
                name: "FK_DiscreteUtilities_Projects_ProjectId",
                table: "DiscreteUtilities",
                column: "ProjectId",
                principalTable: "Projects",
                principalColumn: "Id");

            migrationBuilder.AddForeignKey(
                name: "FK_DiscreteUtilities_Utilities_UtilityId",
                table: "DiscreteUtilities",
                column: "UtilityId",
                principalTable: "Utilities",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_DiscreteUtilities_ValueMetrics_ValueMetricId",
                table: "DiscreteUtilities",
                column: "ValueMetricId",
                principalTable: "ValueMetrics",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }
    }
}
