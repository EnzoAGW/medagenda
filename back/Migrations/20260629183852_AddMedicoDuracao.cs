using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace MedAgenda.Migrations
{
    /// <inheritdoc />
    public partial class AddMedicoDuracao : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "DuracaoConsultaMinutos",
                table: "Medicos",
                type: "int",
                nullable: false,
                defaultValue: 0);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "DuracaoConsultaMinutos",
                table: "Medicos");
        }
    }
}
