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
        .Select(m => new { m.Id, m.Nome, m.CRM, especialidade = m.Especialidade.Nome, especialidadeId = m.EspecialidadeId })
        .ToListAsync();
}).WithTags("Médicos").AllowAnonymous();

app.MapGet("/medicos/{id}/disponibilidade", async (int id, DateOnly data, AppDbContext db) =>
{
    var ocupados = await db.Consultas
        .Where(c => c.MedicoId == id
                 && DateOnly.FromDateTime(c.DataHora) == data
                 && c.Status != StatusConsulta.Cancelada)
        .Select(c => c.DataHora)
        .ToListAsync();

    var slots = GerarSlots(data)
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

    var medico = new Medico
    {
        Nome = req.Nome,
        CRM = req.CRM,
        Email = req.Email,
        EspecialidadeId = req.EspecialidadeId,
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

static List<DateTime> GerarSlots(DateOnly data)
{
    var slots = new List<DateTime>();
    var atual = data.ToDateTime(new TimeOnly(8, 0));
    var fim = data.ToDateTime(new TimeOnly(18, 0));
    while (atual < fim)
    {
        slots.Add(atual);
        atual = atual.AddMinutes(30);
    }
    return slots;
}
