namespace MedAgenda.Models;

public class Consulta
{
    public int Id { get; set; }
    public int PacienteId { get; set; }
    public Paciente Paciente { get; set; } = null!;
    public int MedicoId { get; set; }
    public Medico Medico { get; set; } = null!;
    public DateTime DataHora { get; set; }
    public StatusConsulta Status { get; set; } = StatusConsulta.Agendada;
    public string? Observacoes { get; set; }
    public DateTime CriadoEm { get; set; } = DateTime.UtcNow;
    public Prontuario? Prontuario { get; set; }
}

public enum StatusConsulta { Agendada, Confirmada, Cancelada, Concluida }
