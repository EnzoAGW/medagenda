namespace MedAgenda.DTOs;

public record RegisterRequest(string Nome, string Email, string Senha);
public record LoginRequest(string Email, string Senha);
