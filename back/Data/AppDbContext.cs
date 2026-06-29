using MedAgenda.Models;
using Microsoft.EntityFrameworkCore;

namespace MedAgenda.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Paciente> Pacientes => Set<Paciente>();
    public DbSet<Medico> Medicos => Set<Medico>();
    public DbSet<Especialidade> Especialidades => Set<Especialidade>();
    public DbSet<Consulta> Consultas => Set<Consulta>();
    public DbSet<Prontuario> Prontuarios => Set<Prontuario>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Consulta>()
            .Property(c => c.Status)
            .HasConversion<string>();

        modelBuilder.Entity<Prontuario>()
            .HasOne(p => p.Consulta)
            .WithOne(c => c.Prontuario)
            .HasForeignKey<Prontuario>(p => p.ConsultaId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<Medico>()
            .HasIndex(m => m.CRM)
            .IsUnique();

        modelBuilder.Entity<Paciente>()
            .HasIndex(p => p.Email)
            .IsUnique();
    }

    public static async Task SeedAsync(AppDbContext db)
    {
        if (await db.Especialidades.AnyAsync()) return;

        var especialidades = new[]
        {
            new Especialidade { Nome = "Clínica Geral" },
            new Especialidade { Nome = "Cardiologia" },
            new Especialidade { Nome = "Dermatologia" },
            new Especialidade { Nome = "Ortopedia" },
            new Especialidade { Nome = "Pediatria" }
        };
        db.Especialidades.AddRange(especialidades);
        await db.SaveChangesAsync();

        var medicos = new[]
        {
            new Medico
            {
                Nome = "Dr. Carlos Silva", CRM = "CRM-SP-12345",
                Email = "carlos@medagenda.dev", EspecialidadeId = especialidades[0].Id,
                SenhaHash = BCrypt.Net.BCrypt.HashPassword("med123")
            },
            new Medico
            {
                Nome = "Dra. Ana Souza", CRM = "CRM-SP-67890",
                Email = "ana@medagenda.dev", EspecialidadeId = especialidades[1].Id,
                SenhaHash = BCrypt.Net.BCrypt.HashPassword("med123")
            },
            new Medico
            {
                Nome = "Dr. Pedro Costa", CRM = "CRM-SP-11111",
                Email = "pedro@medagenda.dev", EspecialidadeId = especialidades[2].Id,
                SenhaHash = BCrypt.Net.BCrypt.HashPassword("med123")
            }
        };
        db.Medicos.AddRange(medicos);
        await db.SaveChangesAsync();
    }
}
