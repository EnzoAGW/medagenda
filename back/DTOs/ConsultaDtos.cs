namespace MedAgenda.DTOs;

public record AgendarRequest(int MedicoId, DateTime DataHora, string? Observacoes);
