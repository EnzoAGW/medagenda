namespace MedAgenda.Models;

public class Prontuario
{
    public int Id { get; set; }
    public int ConsultaId { get; set; }
    public Consulta Consulta { get; set; } = null!;
    public string Diagnostico { get; set; } = "";
    public string? CID { get; set; }
    public string? Prescricao { get; set; }
    public string? Observacoes { get; set; }
    public DateTime? RetornoRecomendado { get; set; }
    public DateTime CriadoEm { get; set; } = DateTime.UtcNow;
    public DateTime? AtualizadoEm { get; set; }
}
