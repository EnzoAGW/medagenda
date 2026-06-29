namespace MedAgenda.DTOs;

public record ProntuarioRequest(
    string Diagnostico,
    string? CID,
    string? Prescricao,
    string? Observacoes,
    DateTime? RetornoRecomendado
);
