namespace MedAgenda.DTOs;

public record CadastrarMedicoRequest(string Nome, string CRM, string Email, string Senha, int EspecialidadeId, int DuracaoConsultaMinutos = 30);
public record EspecialidadeRequest(string Nome);
public record AgendarAdminRequest(int PacienteId, int MedicoId, DateTime DataHora, string? Observacoes);
