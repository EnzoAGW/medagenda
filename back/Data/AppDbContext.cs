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

        // ── Especialidades ────────────────────────────────────────────────────
        var clinica     = new Especialidade { Nome = "Clínica Geral" };
        var cardio      = new Especialidade { Nome = "Cardiologia" };
        var dermato     = new Especialidade { Nome = "Dermatologia" };
        var ortopedia   = new Especialidade { Nome = "Ortopedia" };
        var pediatria   = new Especialidade { Nome = "Pediatria" };
        var gineco      = new Especialidade { Nome = "Ginecologia" };

        db.Especialidades.AddRange(clinica, cardio, dermato, ortopedia, pediatria, gineco);
        await db.SaveChangesAsync();

        // ── Médicos ───────────────────────────────────────────────────────────
        var carlos   = new Medico { Nome = "Dr. Carlos Silva",    CRM = "CRM-SP-12345", Email = "carlos@medagenda.dev",   EspecialidadeId = clinica.Id,   DuracaoConsultaMinutos = 30, SenhaHash = BCrypt.Net.BCrypt.HashPassword("med123") };
        var ana      = new Medico { Nome = "Dra. Ana Souza",      CRM = "CRM-SP-67890", Email = "ana@medagenda.dev",      EspecialidadeId = cardio.Id,    DuracaoConsultaMinutos = 45, SenhaHash = BCrypt.Net.BCrypt.HashPassword("med123") };
        var pedro    = new Medico { Nome = "Dr. Pedro Costa",     CRM = "CRM-SP-11111", Email = "pedro@medagenda.dev",    EspecialidadeId = dermato.Id,   DuracaoConsultaMinutos = 20, SenhaHash = BCrypt.Net.BCrypt.HashPassword("med123") };
        var joao     = new Medico { Nome = "Dr. João Ferreira",   CRM = "CRM-RJ-22222", Email = "joao@medagenda.dev",     EspecialidadeId = ortopedia.Id, DuracaoConsultaMinutos = 30, SenhaHash = BCrypt.Net.BCrypt.HashPassword("med123") };
        var juliana  = new Medico { Nome = "Dra. Juliana Lima",   CRM = "CRM-MG-33333", Email = "juliana@medagenda.dev",  EspecialidadeId = pediatria.Id, DuracaoConsultaMinutos = 20, SenhaHash = BCrypt.Net.BCrypt.HashPassword("med123") };
        var fernanda = new Medico { Nome = "Dra. Fernanda Rocha", CRM = "CRM-SP-44444", Email = "fernanda@medagenda.dev", EspecialidadeId = gineco.Id,    DuracaoConsultaMinutos = 30, SenhaHash = BCrypt.Net.BCrypt.HashPassword("med123") };

        db.Medicos.AddRange(carlos, ana, pedro, joao, juliana, fernanda);
        await db.SaveChangesAsync();

        // ── Pacientes ─────────────────────────────────────────────────────────
        var senha = BCrypt.Net.BCrypt.HashPassword("pac123");
        var maria    = new Paciente { Nome = "Maria Santos",     Email = "maria@email.com",    SenhaHash = senha };
        var lucas    = new Paciente { Nome = "Lucas Oliveira",   Email = "lucas@email.com",    SenhaHash = senha };
        var beatriz  = new Paciente { Nome = "Beatriz Alves",    Email = "beatriz@email.com",  SenhaHash = senha };
        var rafael   = new Paciente { Nome = "Rafael Gomes",     Email = "rafael@email.com",   SenhaHash = senha };
        var camila   = new Paciente { Nome = "Camila Martins",   Email = "camila@email.com",   SenhaHash = senha };
        var thiago   = new Paciente { Nome = "Thiago Ribeiro",   Email = "thiago@email.com",   SenhaHash = senha };
        var patricia = new Paciente { Nome = "Patrícia Nunes",   Email = "patricia@email.com", SenhaHash = senha };
        var andre    = new Paciente { Nome = "André Carvalho",   Email = "andre@email.com",    SenhaHash = senha };

        db.Pacientes.AddRange(maria, lucas, beatriz, rafael, camila, thiago, patricia, andre);
        await db.SaveChangesAsync();

        // ── Consultas ─────────────────────────────────────────────────────────
        // Helper: data UTC para N dias atrás em determinado horário
        static DateTime Dt(int diasAtras, int hora, int min = 0) =>
            DateTime.UtcNow.Date.AddDays(-diasAtras).AddHours(hora).AddMinutes(min);

        static DateTime Dt2(int diasFrente, int hora, int min = 0) =>
            DateTime.UtcNow.Date.AddDays(diasFrente).AddHours(hora).AddMinutes(min);

        var consultas = new List<Consulta>
        {
            // ── 30-21 dias atrás (histórico distante — maioria concluída) ──
            new() { PacienteId = maria.Id,    MedicoId = carlos.Id,   DataHora = Dt(30, 9),     Status = StatusConsulta.Concluida  },
            new() { PacienteId = lucas.Id,    MedicoId = ana.Id,      DataHora = Dt(29, 10),    Status = StatusConsulta.Concluida  },
            new() { PacienteId = beatriz.Id,  MedicoId = pedro.Id,    DataHora = Dt(28, 8),     Status = StatusConsulta.Concluida  },
            new() { PacienteId = rafael.Id,   MedicoId = joao.Id,     DataHora = Dt(27, 14),    Status = StatusConsulta.Concluida  },
            new() { PacienteId = camila.Id,   MedicoId = juliana.Id,  DataHora = Dt(26, 11),    Status = StatusConsulta.Concluida  },
            new() { PacienteId = thiago.Id,   MedicoId = fernanda.Id, DataHora = Dt(25, 9, 30), Status = StatusConsulta.Cancelada  },
            new() { PacienteId = patricia.Id, MedicoId = carlos.Id,   DataHora = Dt(24, 15),    Status = StatusConsulta.Concluida  },
            new() { PacienteId = andre.Id,    MedicoId = ana.Id,      DataHora = Dt(23, 10, 30),Status = StatusConsulta.Concluida  },
            new() { PacienteId = maria.Id,    MedicoId = pedro.Id,    DataHora = Dt(22, 8, 30), Status = StatusConsulta.Cancelada  },
            new() { PacienteId = lucas.Id,    MedicoId = joao.Id,     DataHora = Dt(21, 16),    Status = StatusConsulta.Concluida  },

            // ── 20-15 dias atrás ──
            new() { PacienteId = beatriz.Id,  MedicoId = carlos.Id,   DataHora = Dt(20, 9),     Status = StatusConsulta.Concluida  },
            new() { PacienteId = rafael.Id,   MedicoId = fernanda.Id, DataHora = Dt(19, 11),    Status = StatusConsulta.Concluida  },
            new() { PacienteId = camila.Id,   MedicoId = ana.Id,      DataHora = Dt(18, 14),    Status = StatusConsulta.Concluida  },
            new() { PacienteId = thiago.Id,   MedicoId = juliana.Id,  DataHora = Dt(17, 9),     Status = StatusConsulta.Cancelada  },
            new() { PacienteId = patricia.Id, MedicoId = pedro.Id,    DataHora = Dt(16, 10),    Status = StatusConsulta.Concluida  },
            new() { PacienteId = andre.Id,    MedicoId = carlos.Id,   DataHora = Dt(15, 13),    Status = StatusConsulta.Concluida  },

            // ── 14-8 dias atrás ──
            new() { PacienteId = maria.Id,    MedicoId = joao.Id,     DataHora = Dt(14, 8),     Status = StatusConsulta.Concluida  },
            new() { PacienteId = lucas.Id,    MedicoId = fernanda.Id, DataHora = Dt(13, 15),    Status = StatusConsulta.Concluida  },
            new() { PacienteId = beatriz.Id,  MedicoId = ana.Id,      DataHora = Dt(12, 10),    Status = StatusConsulta.Cancelada  },
            new() { PacienteId = rafael.Id,   MedicoId = carlos.Id,   DataHora = Dt(11, 9, 30), Status = StatusConsulta.Concluida  },
            new() { PacienteId = camila.Id,   MedicoId = pedro.Id,    DataHora = Dt(10, 11),    Status = StatusConsulta.Concluida  },
            new() { PacienteId = thiago.Id,   MedicoId = joao.Id,     DataHora = Dt(9, 14),     Status = StatusConsulta.Concluida  },
            new() { PacienteId = patricia.Id, MedicoId = juliana.Id,  DataHora = Dt(8, 9),      Status = StatusConsulta.Concluida  },

            // ── Últimos 7 dias (visíveis no gráfico de volume) ──
            new() { PacienteId = andre.Id,    MedicoId = ana.Id,      DataHora = Dt(7, 10),     Status = StatusConsulta.Concluida  },
            new() { PacienteId = maria.Id,    MedicoId = carlos.Id,   DataHora = Dt(6, 8, 30),  Status = StatusConsulta.Concluida  },
            new() { PacienteId = lucas.Id,    MedicoId = pedro.Id,    DataHora = Dt(6, 11),     Status = StatusConsulta.Cancelada  },
            new() { PacienteId = beatriz.Id,  MedicoId = joao.Id,     DataHora = Dt(5, 9),      Status = StatusConsulta.Concluida  },
            new() { PacienteId = rafael.Id,   MedicoId = fernanda.Id, DataHora = Dt(5, 14),     Status = StatusConsulta.Concluida  },
            new() { PacienteId = camila.Id,   MedicoId = juliana.Id,  DataHora = Dt(4, 10),     Status = StatusConsulta.Concluida  },
            new() { PacienteId = thiago.Id,   MedicoId = ana.Id,      DataHora = Dt(4, 11, 30), Status = StatusConsulta.Confirmada },
            new() { PacienteId = patricia.Id, MedicoId = carlos.Id,   DataHora = Dt(3, 9),      Status = StatusConsulta.Concluida  },
            new() { PacienteId = andre.Id,    MedicoId = pedro.Id,    DataHora = Dt(3, 15),     Status = StatusConsulta.Confirmada },
            new() { PacienteId = maria.Id,    MedicoId = joao.Id,     DataHora = Dt(2, 10),     Status = StatusConsulta.Confirmada },
            new() { PacienteId = lucas.Id,    MedicoId = fernanda.Id, DataHora = Dt(2, 14),     Status = StatusConsulta.Concluida  },
            new() { PacienteId = beatriz.Id,  MedicoId = juliana.Id,  DataHora = Dt(1, 9),      Status = StatusConsulta.Confirmada },
            new() { PacienteId = rafael.Id,   MedicoId = carlos.Id,   DataHora = Dt(1, 11),     Status = StatusConsulta.Agendada   },

            // ── Próximos dias (agenda futura) ──
            new() { PacienteId = camila.Id,   MedicoId = ana.Id,      DataHora = Dt2(1, 10),    Status = StatusConsulta.Confirmada },
            new() { PacienteId = thiago.Id,   MedicoId = carlos.Id,   DataHora = Dt2(1, 14),    Status = StatusConsulta.Agendada   },
            new() { PacienteId = patricia.Id, MedicoId = pedro.Id,    DataHora = Dt2(2, 9),     Status = StatusConsulta.Agendada   },
            new() { PacienteId = andre.Id,    MedicoId = joao.Id,     DataHora = Dt2(3, 11),    Status = StatusConsulta.Agendada   },
            new() { PacienteId = maria.Id,    MedicoId = juliana.Id,  DataHora = Dt2(4, 10),    Status = StatusConsulta.Agendada   },
            new() { PacienteId = lucas.Id,    MedicoId = fernanda.Id, DataHora = Dt2(5, 14),    Status = StatusConsulta.Agendada   },
        };

        db.Consultas.AddRange(consultas);
        await db.SaveChangesAsync();

        // ── Prontuários (para todas as consultas Concluídas) ──────────────────
        var diagnosticos = new[]
        {
            ("Rinofaringite aguda",         "J00",   "Paracetamol 500mg 6/6h por 5 dias. Antialérgico se necessário.",        "Repouso e hidratação."),
            ("Hipertensão arterial estágio 1","I10", "Losartana 50mg 1x/dia em jejum.",                                       "Monitorar PA diariamente."),
            ("Dermatite seborreica",         "L21.9", "Cetoconazol shampoo 3x/semana. Hidratante sem fragância.",             "Evitar produtos abrasivos."),
            ("Entorse de tornozelo",         "S93.4", "Ibuprofeno 600mg 8/8h por 7 dias. Compressão e elevação.",            "Fisioterapia em 15 dias."),
            ("Otite média aguda",            "H66.0", "Amoxicilina 500mg 8/8h por 10 dias. Analgésico se dor.",              "Evitar piscina por 30 dias."),
            ("Gastroenterite viral",         "A08.4", "Soro de reidratação oral. Dieta leve por 48h.",                       "Retornar se febre persistir."),
            ("Lombalgia inespecífica",       "M54.5", "Relaxante muscular 5mg 12/12h por 5 dias. Fisioterapia.",             "Evitar esforços por 1 semana."),
            ("Infecção urinária",            "N39.0", "Ciprofloxacino 500mg 12/12h por 7 dias. Aumentar ingestão hídrica.",  "Urina cultura de controle em 14 dias."),
            ("Asma leve persistente",        "J45.2", "Budesonida inalatória 200mcg 2x/dia. Salbutamol resgate.",            "Espirometria em 3 meses."),
            ("Conjuntivite bacteriana",      "H10.0", "Tobramicina colírio 4x/dia por 7 dias.",                              "Não compartilhar toalhas."),
        };

        var prontuarios = new List<Prontuario>();
        var idx = 0;
        foreach (var c in consultas.Where(c => c.Status == StatusConsulta.Concluida))
        {
            var (diag, cid, presc, obs) = diagnosticos[idx % diagnosticos.Length];
            prontuarios.Add(new Prontuario
            {
                ConsultaId = c.Id,
                Diagnostico = diag,
                CID = cid,
                Prescricao = presc,
                Observacoes = obs,
                RetornoRecomendado = c.DataHora.AddDays(30),
                CriadoEm = c.DataHora.AddMinutes(30),
            });
            idx++;
        }

        db.Prontuarios.AddRange(prontuarios);
        await db.SaveChangesAsync();
    }
}
