using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using MedAgenda.Data;
using MedAgenda.DTOs;
using MedAgenda.Models;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);

// ── DATABASE ───────────────────────────────────────────────────────────────────
builder.Services.AddDbContext<AppDbContext>(opts =>
    opts.UseSqlServer(builder.Configuration.GetConnectionString("Default")));

// ── AUTH ───────────────────────────────────────────────────────────────────────
var jwtKey = builder.Configuration["Jwt:Key"]!;
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(opts =>
    {
        opts.MapInboundClaims = false;
        opts.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            ValidateIssuer = false,
            ValidateAudience = false,
            RoleClaimType = "role",
            NameClaimType = "name"
        };
    });

builder.Services.AddAuthorization();

// ── SWAGGER ────────────────────────────────────────────────────────────────────
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// ── CORS ───────────────────────────────────────────────────────────────────────
builder.Services.AddCors(opts =>
    opts.AddDefaultPolicy(p => p
        .WithOrigins("http://localhost:3000")
        .AllowAnyHeader()
        .AllowAnyMethod()));

var app = builder.Build();

// ── MIGRATE + SEED ─────────────────────────────────────────────────────────────
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    await db.Database.MigrateAsync();
    await AppDbContext.SeedAsync(db);
}

app.UseSwagger();
app.UseSwaggerUI();
app.UseCors();
app.UseAuthentication();
app.UseAuthorization();

// token → (email, expiry) — in-memory, reset on restart (demo only)
var resetTokens = new Dictionary<string, (string email, DateTime expiry)>();

// ══════════════════════════════════════════════════════════════════════════════
// AUTH
// ══════════════════════════════════════════════════════════════════════════════

app.MapPost("/auth/register", async (RegisterRequest req, AppDbContext db) =>
{
    if (await db.Pacientes.AnyAsync(p => p.Email == req.Email))
        return Results.Conflict(new { error = "Email já cadastrado." });

    var paciente = new Paciente
    {
        Nome = req.Nome,
        Email = req.Email,
        SenhaHash = BCrypt.Net.BCrypt.HashPassword(req.Senha)
    };
    db.Pacientes.Add(paciente);
    await db.SaveChangesAsync();
    return Results.Created($"/pacientes/{paciente.Id}", new { paciente.Id, paciente.Nome, paciente.Email });
}).WithTags("Auth").AllowAnonymous();

app.MapPost("/auth/login", async (LoginRequest req, AppDbContext db, IConfiguration config) =>
{
    var paciente = await db.Pacientes.FirstOrDefaultAsync(p => p.Email == req.Email);
    if (paciente != null && BCrypt.Net.BCrypt.Verify(req.Senha, paciente.SenhaHash))
        return Results.Ok(new
        {
            token = GerarToken(paciente.Id.ToString(), paciente.Nome, "paciente", config),
            role = "paciente", nome = paciente.Nome, id = paciente.Id
        });

    var medico = await db.Medicos.FirstOrDefaultAsync(m => m.Email == req.Email);
    if (medico != null && BCrypt.Net.BCrypt.Verify(req.Senha, medico.SenhaHash))
        return Results.Ok(new
        {
            token = GerarToken(medico.Id.ToString(), medico.Nome, "medico", config),
            role = "medico", nome = medico.Nome, id = medico.Id
        });

    if (req.Email == config["Admin:Email"] && req.Senha == config["Admin:Senha"])
        return Results.Ok(new
        {
            token = GerarToken("0", "Admin", "admin", config),
            role = "admin", nome = "Admin", id = 0
        });

    return Results.Unauthorized();
}).WithTags("Auth").AllowAnonymous();

app.MapPost("/auth/forgot-password", async (ForgotPasswordRequest req, AppDbContext db) =>
{
    var paciente = await db.Pacientes.FirstOrDefaultAsync(p => p.Email == req.Email);
    var medico   = await db.Medicos.FirstOrDefaultAsync(m => m.Email == req.Email);
    if (paciente is null && medico is null)
        return Results.Ok(new { message = "Se o e-mail existir, um token será gerado." });

    var token = Guid.NewGuid().ToString("N")[..8].ToUpper();
    resetTokens[token] = (req.Email, DateTime.UtcNow.AddMinutes(15));

    // Em produção: enviar por e-mail. Aqui retornamos no corpo para fins de demo.
    return Results.Ok(new { message = "Token gerado (demo — em produção seria enviado por e-mail).", token });
}).WithTags("Auth").AllowAnonymous();

app.MapPost("/auth/reset-password", async (ResetPasswordRequest req, AppDbContext db) =>
{
    if (!resetTokens.TryGetValue(req.Token.ToUpper(), out var entry) || entry.expiry < DateTime.UtcNow)
    {
        resetTokens.Remove(req.Token.ToUpper());
        return Results.BadRequest(new { error = "Token inválido ou expirado." });
    }

    var email = entry.email;
    resetTokens.Remove(req.Token.ToUpper());

    var novoHash = BCrypt.Net.BCrypt.HashPassword(req.NovaSenha);
    var paciente = await db.Pacientes.FirstOrDefaultAsync(p => p.Email == email);
    if (paciente is not null) { paciente.SenhaHash = novoHash; }
    else
    {
        var medico = await db.Medicos.FirstOrDefaultAsync(m => m.Email == email);
        if (medico is not null) medico.SenhaHash = novoHash;
    }

    await db.SaveChangesAsync();
    return Results.Ok(new { message = "Senha redefinida com sucesso." });
}).WithTags("Auth").AllowAnonymous();

// ══════════════════════════════════════════════════════════════════════════════
// ESPECIALIDADES
// ══════════════════════════════════════════════════════════════════════════════

app.MapGet("/especialidades", async (AppDbContext db) =>
    await db.Especialidades
        .OrderBy(e => e.Nome)
        .Select(e => new { e.Id, e.Nome })
        .ToListAsync()
).WithTags("Especialidades").AllowAnonymous();

// ══════════════════════════════════════════════════════════════════════════════
// MÉDICOS
// ══════════════════════════════════════════════════════════════════════════════

app.MapGet("/medicos", async (int? especialidadeId, AppDbContext db) =>
{
    var q = db.Medicos.Include(m => m.Especialidade).AsQueryable();
    if (especialidadeId.HasValue)
        q = q.Where(m => m.EspecialidadeId == especialidadeId.Value);

    return await q.OrderBy(m => m.Nome)
        .Select(m => new { m.Id, m.Nome, m.CRM, especialidade = m.Especialidade.Nome, especialidadeId = m.EspecialidadeId, m.DuracaoConsultaMinutos })
        .ToListAsync();
}).WithTags("Médicos").AllowAnonymous();

app.MapGet("/medicos/{id}/disponibilidade", async (int id, DateOnly data, AppDbContext db) =>
{
    var medico = await db.Medicos.FindAsync(id);
    if (medico is null) return Results.NotFound();

    var ocupados = await db.Consultas
        .Where(c => c.MedicoId == id
                 && DateOnly.FromDateTime(c.DataHora) == data
                 && c.Status != StatusConsulta.Cancelada)
        .Select(c => c.DataHora)
        .ToListAsync();

    var slots = GerarSlots(data, medico.DuracaoConsultaMinutos)
        .Where(s => !ocupados.Contains(s))
        .Select(s => s.ToString("HH:mm"))
        .ToList();

    return Results.Ok(slots);
}).WithTags("Médicos").AllowAnonymous();

// ══════════════════════════════════════════════════════════════════════════════
// CONSULTAS — PACIENTE
// ══════════════════════════════════════════════════════════════════════════════

app.MapGet("/consultas", async (ClaimsPrincipal user, AppDbContext db) =>
{
    var pacienteId = int.Parse(user.FindFirstValue("sub")!);
    return await db.Consultas
        .Include(c => c.Medico).ThenInclude(m => m.Especialidade)
        .Where(c => c.PacienteId == pacienteId)
        .OrderByDescending(c => c.DataHora)
        .Select(c => new
        {
            c.Id, c.DataHora, status = c.Status.ToString(), c.Observacoes,
            medico = c.Medico.Nome,
            especialidade = c.Medico.Especialidade.Nome
        })
        .ToListAsync();
})
.RequireAuthorization(p => p.RequireRole("paciente"))
.WithTags("Consultas");

app.MapPost("/consultas", async (AgendarRequest req, ClaimsPrincipal user, AppDbContext db) =>
{
    var pacienteId = int.Parse(user.FindFirstValue("sub")!);

    if (req.DataHora < DateTime.UtcNow)
        return Results.BadRequest(new { error = "Não é possível agendar consultas no passado." });

    var conflito = await db.Consultas.AnyAsync(c =>
        c.MedicoId == req.MedicoId &&
        c.DataHora == req.DataHora &&
        c.Status != StatusConsulta.Cancelada);

    if (conflito)
        return Results.Conflict(new { error = "Horário indisponível para este médico." });

    var consulta = new Consulta
    {
        PacienteId = pacienteId,
        MedicoId = req.MedicoId,
        DataHora = req.DataHora,
        Observacoes = req.Observacoes
    };
    db.Consultas.Add(consulta);
    await db.SaveChangesAsync();
    return Results.Created($"/consultas/{consulta.Id}", new { consulta.Id, status = consulta.Status.ToString() });
})
.RequireAuthorization(p => p.RequireRole("paciente"))
.WithTags("Consultas");

app.MapDelete("/consultas/{id}", async (int id, ClaimsPrincipal user, AppDbContext db) =>
{
    var pacienteId = int.Parse(user.FindFirstValue("sub")!);
    var consulta = await db.Consultas.FindAsync(id);

    if (consulta is null || consulta.PacienteId != pacienteId) return Results.NotFound();
    if (consulta.Status != StatusConsulta.Agendada)
        return Results.BadRequest(new { error = "Somente consultas com status 'Agendada' podem ser canceladas." });

    consulta.Status = StatusConsulta.Cancelada;
    await db.SaveChangesAsync();
    return Results.NoContent();
})
.RequireAuthorization(p => p.RequireRole("paciente"))
.WithTags("Consultas");

// ══════════════════════════════════════════════════════════════════════════════
// CONSULTAS — MÉDICO
// ══════════════════════════════════════════════════════════════════════════════

app.MapGet("/medico/consultas", async (ClaimsPrincipal user, AppDbContext db) =>
{
    var medicoId = int.Parse(user.FindFirstValue("sub")!);
    return await db.Consultas
        .Include(c => c.Paciente)
        .Where(c => c.MedicoId == medicoId)
        .OrderByDescending(c => c.DataHora)
        .Select(c => new { c.Id, c.DataHora, status = c.Status.ToString(), c.Observacoes, paciente = c.Paciente.Nome })
        .ToListAsync();
})
.RequireAuthorization(p => p.RequireRole("medico"))
.WithTags("Médico");

app.MapPut("/consultas/{id}/confirmar", async (int id, AppDbContext db) =>
{
    var consulta = await db.Consultas.FindAsync(id);
    if (consulta is null) return Results.NotFound();
    consulta.Status = StatusConsulta.Confirmada;
    await db.SaveChangesAsync();
    return Results.Ok(new { consulta.Id, status = consulta.Status.ToString() });
})
.RequireAuthorization(p => p.RequireRole("medico", "admin"))
.WithTags("Médico");

app.MapPut("/consultas/{id}/concluir", async (int id, AppDbContext db) =>
{
    var consulta = await db.Consultas.FindAsync(id);
    if (consulta is null) return Results.NotFound();
    consulta.Status = StatusConsulta.Concluida;
    await db.SaveChangesAsync();
    return Results.Ok(new { consulta.Id, status = consulta.Status.ToString() });
})
.RequireAuthorization(p => p.RequireRole("medico", "admin"))
.WithTags("Médico");

// ══════════════════════════════════════════════════════════════════════════════
// PRONTUÁRIO
// ══════════════════════════════════════════════════════════════════════════════

app.MapPost("/consultas/{id}/prontuario", async (int id, ProntuarioRequest req, ClaimsPrincipal user, AppDbContext db) =>
{
    var consulta = await db.Consultas
        .Include(c => c.Prontuario)
        .FirstOrDefaultAsync(c => c.Id == id);

    if (consulta is null) return Results.NotFound();

    // médico só pode registrar prontuário das suas próprias consultas
    var isAdmin = user.IsInRole("admin");
    if (!isAdmin)
    {
        var medicoId = int.Parse(user.FindFirstValue("sub")!);
        if (consulta.MedicoId != medicoId)
            return Results.Forbid();
    }

    if (consulta.Status == StatusConsulta.Cancelada)
        return Results.BadRequest(new { error = "Não é possível registrar prontuário em consulta cancelada." });

    if (string.IsNullOrWhiteSpace(req.Diagnostico))
        return Results.BadRequest(new { error = "Diagnóstico é obrigatório." });

    if (consulta.Prontuario is null)
    {
        consulta.Prontuario = new Prontuario
        {
            ConsultaId = consulta.Id,
            Diagnostico = req.Diagnostico,
            CID = req.CID,
            Prescricao = req.Prescricao,
            Observacoes = req.Observacoes,
            RetornoRecomendado = req.RetornoRecomendado
        };
    }
    else
    {
        consulta.Prontuario.Diagnostico = req.Diagnostico;
        consulta.Prontuario.CID = req.CID;
        consulta.Prontuario.Prescricao = req.Prescricao;
        consulta.Prontuario.Observacoes = req.Observacoes;
        consulta.Prontuario.RetornoRecomendado = req.RetornoRecomendado;
        consulta.Prontuario.AtualizadoEm = DateTime.UtcNow;
    }

    consulta.Status = StatusConsulta.Concluida;
    await db.SaveChangesAsync();

    return Results.Ok(new
    {
        consulta.Prontuario!.Id,
        consulta.Prontuario.Diagnostico,
        consulta.Prontuario.CID,
        consulta.Prontuario.Prescricao,
        consulta.Prontuario.Observacoes,
        consulta.Prontuario.RetornoRecomendado,
        consulta.Prontuario.CriadoEm,
    });
})
.RequireAuthorization(p => p.RequireRole("medico", "admin"))
.WithTags("Prontuário");

app.MapGet("/consultas/{id}/prontuario", async (int id, ClaimsPrincipal user, AppDbContext db) =>
{
    var consulta = await db.Consultas
        .Include(c => c.Prontuario)
        .FirstOrDefaultAsync(c => c.Id == id);

    if (consulta is null || consulta.Prontuario is null)
        return Results.NotFound();

    var role = user.FindFirstValue("role");
    var userId = int.Parse(user.FindFirstValue("sub")!);

    var temAcesso = role switch
    {
        "paciente" => consulta.PacienteId == userId,
        "medico"   => consulta.MedicoId == userId,
        "admin"    => true,
        _          => false
    };

    if (!temAcesso) return Results.Forbid();

    return Results.Ok(new
    {
        consulta.Prontuario.Id,
        consulta.Prontuario.Diagnostico,
        consulta.Prontuario.CID,
        consulta.Prontuario.Prescricao,
        consulta.Prontuario.Observacoes,
        consulta.Prontuario.RetornoRecomendado,
        consulta.Prontuario.CriadoEm,
        consulta.Prontuario.AtualizadoEm,
    });
})
.RequireAuthorization()
.WithTags("Prontuário");

// ══════════════════════════════════════════════════════════════════════════════
// ADMIN
// ══════════════════════════════════════════════════════════════════════════════

app.MapGet("/admin/consultas", async (AppDbContext db) =>
    await db.Consultas
        .Include(c => c.Paciente)
        .Include(c => c.Medico)
        .OrderByDescending(c => c.DataHora)
        .Select(c => new
        {
            c.Id, c.DataHora, status = c.Status.ToString(),
            paciente = c.Paciente.Nome,
            medico = c.Medico.Nome
        })
        .ToListAsync()
)
.RequireAuthorization(p => p.RequireRole("admin"))
.WithTags("Admin");

app.MapPost("/admin/medicos", async (CadastrarMedicoRequest req, AppDbContext db) =>
{
    if (await db.Medicos.AnyAsync(m => m.CRM == req.CRM))
        return Results.Conflict(new { error = "CRM já cadastrado." });

    var duracaoValida = new[] { 15, 20, 30, 45, 60 }.Contains(req.DuracaoConsultaMinutos) ? req.DuracaoConsultaMinutos : 30;
    var medico = new Medico
    {
        Nome = req.Nome,
        CRM = req.CRM,
        Email = req.Email,
        EspecialidadeId = req.EspecialidadeId,
        DuracaoConsultaMinutos = duracaoValida,
        SenhaHash = BCrypt.Net.BCrypt.HashPassword(req.Senha)
    };
    db.Medicos.Add(medico);
    await db.SaveChangesAsync();
    return Results.Created($"/medicos/{medico.Id}", new { medico.Id, medico.Nome, medico.CRM });
})
.RequireAuthorization(p => p.RequireRole("admin"))
.WithTags("Admin");

app.MapPost("/admin/especialidades", async (EspecialidadeRequest req, AppDbContext db) =>
{
    var especialidade = new Especialidade { Nome = req.Nome };
    db.Especialidades.Add(especialidade);
    await db.SaveChangesAsync();
    return Results.Created($"/especialidades/{especialidade.Id}", new { especialidade.Id, especialidade.Nome });
})
.RequireAuthorization(p => p.RequireRole("admin"))
.WithTags("Admin");

app.MapGet("/admin/pacientes", async (AppDbContext db) =>
    await db.Pacientes
        .OrderBy(p => p.Nome)
        .Select(p => new { p.Id, p.Nome, p.Email })
        .ToListAsync()
)
.RequireAuthorization(p => p.RequireRole("admin"))
.WithTags("Admin");

app.MapGet("/admin/dashboard", async (AppDbContext db) =>
{
    var agora = DateTime.UtcNow;
    var seteDiasAtras = agora.AddDays(-7).Date;

    var consultas = await db.Consultas
        .Include(c => c.Medico).ThenInclude(m => m.Especialidade)
        .ToListAsync();

    var total = consultas.Count;
    var porStatus = consultas
        .GroupBy(c => c.Status.ToString())
        .ToDictionary(g => g.Key, g => g.Count());

    var porEspecialidade = consultas
        .GroupBy(c => c.Medico.Especialidade.Nome)
        .Select(g => new { especialidade = g.Key, total = g.Count(), concluidas = g.Count(c => c.Status == StatusConsulta.Concluida) })
        .OrderByDescending(x => x.total)
        .Take(6)
        .ToList();

    var topMedicos = consultas
        .Where(c => c.Status == StatusConsulta.Concluida)
        .GroupBy(c => c.Medico.Nome)
        .Select(g => new { medico = g.Key, concluidas = g.Count() })
        .OrderByDescending(x => x.concluidas)
        .Take(5)
        .ToList();

    var volumeDiario = consultas
        .Where(c => c.DataHora.Date >= seteDiasAtras)
        .GroupBy(c => c.DataHora.Date)
        .Select(g => new { data = g.Key.ToString("yyyy-MM-dd"), total = g.Count() })
        .OrderBy(x => x.data)
        .ToList();

    var concluidas = porStatus.GetValueOrDefault("Concluida", 0);
    var taxaConclusao = total > 0 ? Math.Round((double)concluidas / total * 100, 1) : 0;

    return Results.Ok(new
    {
        total,
        porStatus,
        taxaConclusao,
        porEspecialidade,
        topMedicos,
        volumeDiario,
    });
})
.RequireAuthorization(p => p.RequireRole("admin"))
.WithTags("Admin");

app.MapPost("/admin/consultas", async (AgendarAdminRequest req, AppDbContext db) =>
{
    if (req.DataHora < DateTime.UtcNow)
        return Results.BadRequest(new { error = "Não é possível agendar consultas no passado." });

    var conflito = await db.Consultas.AnyAsync(c =>
        c.MedicoId == req.MedicoId &&
        c.DataHora == req.DataHora &&
        c.Status != StatusConsulta.Cancelada);

    if (conflito)
        return Results.Conflict(new { error = "Horário indisponível para este médico." });

    var consulta = new Consulta
    {
        PacienteId = req.PacienteId,
        MedicoId = req.MedicoId,
        DataHora = req.DataHora,
        Observacoes = req.Observacoes
    };
    db.Consultas.Add(consulta);
    await db.SaveChangesAsync();
    return Results.Created($"/consultas/{consulta.Id}", new { consulta.Id, status = consulta.Status.ToString() });
})
.RequireAuthorization(p => p.RequireRole("admin"))
.WithTags("Admin");

app.Run();

// ══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════════════════════════════

static string GerarToken(string id, string nome, string role, IConfiguration config)
{
    var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(config["Jwt:Key"]!));
    var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
    var token = new JwtSecurityToken(
        claims: [
            new Claim("sub", id),
            new Claim("name", nome),
            new Claim("role", role)
        ],
        expires: DateTime.UtcNow.AddDays(7),
        signingCredentials: creds
    );
    return new JwtSecurityTokenHandler().WriteToken(token);
}

static List<DateTime> GerarSlots(DateOnly data, int duracaoMinutos = 30)
{
    var slots = new List<DateTime>();
    var atual = data.ToDateTime(new TimeOnly(8, 0));
    var fim = data.ToDateTime(new TimeOnly(18, 0));
    while (atual < fim)
    {
        slots.Add(atual);
        atual = atual.AddMinutes(duracaoMinutos);
    }
    return slots;
}
