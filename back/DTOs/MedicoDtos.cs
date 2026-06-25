namespace MedAgenda.DTOs;

public record CadastrarMedicoRequest(string Nome, string CRM, string Email, string Senha, int EspecialidadeId);
public record EspecialidadeRequest(string Nome);
