namespace MedAgenda.Models;

public class Medico
{
    public int Id { get; set; }
    public string Nome { get; set; } = "";
    public string CRM { get; set; } = "";
    public string Email { get; set; } = "";
    public string SenhaHash { get; set; } = "";
    public int EspecialidadeId { get; set; }
    public int DuracaoConsultaMinutos { get; set; } = 30;
    public Especialidade Especialidade { get; set; } = null!;
    public ICollection<Consulta> Consultas { get; set; } = [];
}
