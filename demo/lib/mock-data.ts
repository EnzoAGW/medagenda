export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

type Role = "admin" | "medico" | "paciente";

interface MockUser {
  id: number;
  nome: string;
  email: string;
  senha: string;
  role: Role;
  medicoId?: number;
  pacienteId?: number;
}

interface Especialidade {
  id: number;
  nome: string;
}

interface Medico {
  id: number;
  nome: string;
  crm: string;
  especialidade: string;
  especialidadeId: number;
  duracaoConsultaMinutos: number;
}

interface Paciente {
  id: number;
  nome: string;
  email: string;
}

type StatusConsulta = "Agendada" | "Confirmada" | "Cancelada" | "Concluida";

interface Consulta {
  id: number;
  pacienteId: number;
  medicoId: number;
  dataHora: string;
  status: StatusConsulta;
  observacoes: string | null;
}

interface Prontuario {
  id: number;
  consultaId: number;
  diagnostico: string;
  cid: string | null;
  prescricao: string | null;
  observacoes: string | null;
  retornoRecomendado: string | null;
  criadoEm: string;
  atualizadoEm: string | null;
}

let especialidades: Especialidade[] = [
  { id: 1, nome: "Cardiologia" },
  { id: 2, nome: "Dermatologia" },
  { id: 3, nome: "Pediatria" },
  { id: 4, nome: "Ortopedia" },
];

let medicos: Medico[] = [
  { id: 1, nome: "Dr. Carlos Andrade", crm: "SP-123456", especialidade: "Cardiologia", especialidadeId: 1, duracaoConsultaMinutos: 30 },
  { id: 2, nome: "Dra. Beatriz Nogueira", crm: "SP-234567", especialidade: "Dermatologia", especialidadeId: 2, duracaoConsultaMinutos: 20 },
  { id: 3, nome: "Dr. Rafael Souza", crm: "SP-345678", especialidade: "Pediatria", especialidadeId: 3, duracaoConsultaMinutos: 30 },
  { id: 4, nome: "Dra. Fernanda Lima", crm: "SP-456789", especialidade: "Ortopedia", especialidadeId: 4, duracaoConsultaMinutos: 45 },
];

let pacientes: Paciente[] = [
  { id: 1, nome: "Maria Silva", email: "maria@email.com" },
  { id: 2, nome: "João Pereira", email: "joao.pereira@example.com" },
  { id: 3, nome: "Ana Costa", email: "ana.costa@example.com" },
];

const users: MockUser[] = [
  { id: 1, nome: "Admin", email: "admin@medagenda.dev", senha: "admin123", role: "admin" },
  { id: 2, nome: "Dr. Carlos Andrade", email: "carlos@medagenda.dev", senha: "med123", role: "medico", medicoId: 1 },
  { id: 3, nome: "Maria Silva", email: "maria@email.com", senha: "pac123", role: "paciente", pacienteId: 1 },
];

let consultas: Consulta[] = [];
let prontuarios: Prontuario[] = [];
let nextUserId = users.length + 1;
let nextPacienteId = pacientes.length + 1;
let nextMedicoId = medicos.length + 1;
let nextEspecialidadeId = especialidades.length + 1;
let nextConsultaId = 1;
let nextProntuarioId = 1;

const resetTokens = new Map<string, { userId: number; expiresAt: number }>();

function atTime(base: Date, hour: number, minute = 0): Date {
  const d = new Date(base);
  d.setHours(hour, minute, 0, 0);
  return d;
}

function seedConsultas() {
  const today = new Date();
  const plan: Array<{
    dayOffset: number; hour: number; minute?: number;
    medicoId: number; pacienteId: number; status: StatusConsulta;
    observacoes?: string;
    prontuario?: Omit<Prontuario, "id" | "consultaId" | "criadoEm" | "atualizadoEm">;
  }> = [
    {
      dayOffset: -12, hour: 10, medicoId: 1, pacienteId: 1, status: "Concluida",
      observacoes: "Dor no peito ao esforço",
      prontuario: { diagnostico: "Hipertensão arterial leve, sem sinais de doença coronariana aguda.", cid: "I10", prescricao: "Losartana 50mg, 1x ao dia", observacoes: "Reavaliar em 3 meses.", retornoRecomendado: null },
    },
    {
      dayOffset: -6, hour: 14, medicoId: 2, pacienteId: 2, status: "Concluida",
      observacoes: "Mancha na pele",
      prontuario: { diagnostico: "Dermatite de contato.", cid: "L23", prescricao: "Hidrocortisona creme 1%, 2x ao dia por 7 dias", observacoes: null, retornoRecomendado: null },
    },
    { dayOffset: -3, hour: 9, medicoId: 3, pacienteId: 3, status: "Cancelada", observacoes: "Consulta de rotina" },
    { dayOffset: 0, hour: 15, medicoId: 1, pacienteId: 1, status: "Confirmada", observacoes: "Retorno" },
    { dayOffset: 1, hour: 11, medicoId: 4, pacienteId: 2, status: "Agendada", observacoes: "Dor no joelho" },
    { dayOffset: 2, hour: 16, minute: 30, medicoId: 1, pacienteId: 3, status: "Agendada" },
  ];

  for (const p of plan) {
    const day = new Date(today);
    day.setDate(day.getDate() + p.dayOffset);
    const dataHora = atTime(day, p.hour, p.minute ?? 0).toISOString();

    const consulta: Consulta = {
      id: nextConsultaId++,
      pacienteId: p.pacienteId,
      medicoId: p.medicoId,
      dataHora,
      status: p.status,
      observacoes: p.observacoes ?? null,
    };
    consultas.push(consulta);

    if (p.prontuario) {
      prontuarios.push({
        id: nextProntuarioId++,
        consultaId: consulta.id,
        criadoEm: dataHora,
        atualizadoEm: null,
        ...p.prontuario,
      });
    }
  }
}
seedConsultas();

const BUSINESS_START_HOUR = 9;
const BUSINESS_END_HOUR = 18;

function isBusinessDay(date: Date): boolean {
  const day = date.getDay();
  return day >= 1 && day <= 5;
}

function generateHorarios(medicoId: number, dataStr: string): string[] {
  const medico = medicos.find((m) => m.id === medicoId);
  if (!medico) throw new ApiError(404, "Médico não encontrado.");

  const [y, m, d] = dataStr.split("-").map(Number);
  const dayDate = new Date(y, (m ?? 1) - 1, d ?? 1);
  if (!isBusinessDay(dayDate)) return [];

  const now = new Date();
  const busy = consultas.filter(
    (c) => c.medicoId === medicoId && c.status !== "Cancelada" && sameDay(new Date(c.dataHora), dayDate)
  );

  const slots: string[] = [];
  let cursor = atTime(dayDate, BUSINESS_START_HOUR);
  const end = atTime(dayDate, BUSINESS_END_HOUR);

  while (addMinutes(cursor, medico.duracaoConsultaMinutos) <= end) {
    const isBusy = busy.some((c) => new Date(c.dataHora).getTime() === cursor.getTime());
    const isPast = cursor < now;
    if (!isBusy && !isPast) {
      slots.push(`${String(cursor.getHours()).padStart(2, "0")}:${String(cursor.getMinutes()).padStart(2, "0")}`);
    }
    cursor = addMinutes(cursor, medico.duracaoConsultaMinutos);
  }

  return slots;
}

function addMinutes(d: Date, minutes: number): Date {
  return new Date(d.getTime() + minutes * 60000);
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function denormalizeForPaciente(c: Consulta) {
  const medico = medicos.find((m) => m.id === c.medicoId);
  return {
    id: c.id,
    dataHora: c.dataHora,
    status: c.status,
    observacoes: c.observacoes,
    medico: medico?.nome ?? "Desconhecido",
    especialidade: medico?.especialidade ?? "",
  };
}

function denormalizeForMedico(c: Consulta) {
  const paciente = pacientes.find((p) => p.id === c.pacienteId);
  return {
    id: c.id,
    dataHora: c.dataHora,
    status: c.status,
    observacoes: c.observacoes,
    paciente: paciente?.nome ?? "Desconhecido",
  };
}

function denormalizeForAdmin(c: Consulta) {
  const medico = medicos.find((m) => m.id === c.medicoId);
  const paciente = pacientes.find((p) => p.id === c.pacienteId);
  return {
    id: c.id,
    dataHora: c.dataHora,
    status: c.status,
    paciente: paciente?.nome ?? "Desconhecido",
    medico: medico?.nome ?? "Desconhecido",
  };
}

function userById(id: number): MockUser {
  const u = users.find((u) => u.id === id);
  if (!u) throw new ApiError(401, "Sessão inválida.");
  return u;
}

function randomToken(): string {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

export const mockDb = {
  login(email: string, senha: string) {
    const user = users.find((u) => u.email.toLowerCase() === email?.toLowerCase() && u.senha === senha);
    if (!user) throw new ApiError(401, "E-mail ou senha inválidos.");

    const token = `demo.${btoa(JSON.stringify({ sub: user.id }))}.mock`;
    return { token, role: user.role, nome: user.nome, id: user.id };
  },

  register(nome: string, email: string, senha: string) {
    if (users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
      throw new ApiError(409, "Já existe uma conta com este e-mail.");
    }
    const paciente: Paciente = { id: nextPacienteId++, nome, email };
    pacientes.push(paciente);
    users.push({ id: nextUserId++, nome, email, senha, role: "paciente", pacienteId: paciente.id });
    return { message: "Conta criada com sucesso." };
  },

  forgotPassword(email: string) {
    const user = users.find((u) => u.email.toLowerCase() === email.toLowerCase());
    if (!user) return { message: "Se o e-mail existir, um token foi gerado." };
    const token = randomToken();
    resetTokens.set(token, { userId: user.id, expiresAt: Date.now() + 15 * 60_000 });
    return { message: "Token gerado.", token };
  },

  resetPassword(token: string, novaSenha: string) {
    const entry = resetTokens.get(token.toUpperCase());
    if (!entry || entry.expiresAt < Date.now()) throw new ApiError(400, "Token inválido ou expirado.");
    const user = userById(entry.userId);
    user.senha = novaSenha;
    resetTokens.delete(token.toUpperCase());
    return { message: "Senha redefinida com sucesso." };
  },

  getEspecialidades(): Especialidade[] {
    return [...especialidades];
  },

  getMedicos(especialidadeId?: number): Medico[] {
    return especialidadeId
      ? medicos.filter((m) => m.especialidadeId === especialidadeId)
      : [...medicos];
  },

  getDisponibilidade(medicoId: number, data: string): string[] {
    return generateHorarios(medicoId, data);
  },

  getConsultas(userId: number) {
    const user = userById(userId);
    return consultas
      .filter((c) => c.pacienteId === user.pacienteId)
      .sort((a, b) => new Date(b.dataHora).getTime() - new Date(a.dataHora).getTime())
      .map(denormalizeForPaciente);
  },

  agendarConsulta(userId: number, medicoId: number, dataHora: string, observacoes?: string) {
    const user = userById(userId);
    if (!user.pacienteId) throw new ApiError(403, "Apenas pacientes podem agendar.");
    this.assertSlotFree(medicoId, dataHora);

    const consulta: Consulta = {
      id: nextConsultaId++,
      pacienteId: user.pacienteId,
      medicoId,
      dataHora,
      status: "Agendada",
      observacoes: observacoes ?? null,
    };
    consultas.push(consulta);
    return denormalizeForPaciente(consulta);
  },

  adminAgendarConsulta(pacienteId: number, medicoId: number, dataHora: string, observacoes: string | null) {
    this.assertSlotFree(medicoId, dataHora);
    const consulta: Consulta = {
      id: nextConsultaId++,
      pacienteId,
      medicoId,
      dataHora,
      status: "Agendada",
      observacoes,
    };
    consultas.push(consulta);
    return denormalizeForAdmin(consulta);
  },

  assertSlotFree(medicoId: number, dataHora: string) {
    const target = new Date(dataHora).getTime();
    const conflict = consultas.some(
      (c) => c.medicoId === medicoId && c.status !== "Cancelada" && new Date(c.dataHora).getTime() === target
    );
    if (conflict) throw new ApiError(409, "Este horário não está mais disponível.");
  },

  cancelarConsulta(userId: number, consultaId: number) {
    const user = userById(userId);
    const consulta = consultas.find((c) => c.id === consultaId);
    if (!consulta) throw new ApiError(404, "Consulta não encontrada.");
    if (user.pacienteId && consulta.pacienteId !== user.pacienteId) {
      throw new ApiError(403, "Você não pode cancelar esta consulta.");
    }
    consulta.status = "Cancelada";
  },

  getConsultasMedico(userId: number) {
    const user = userById(userId);
    return consultas
      .filter((c) => c.medicoId === user.medicoId)
      .sort((a, b) => new Date(a.dataHora).getTime() - new Date(b.dataHora).getTime())
      .map(denormalizeForMedico);
  },

  confirmarConsulta(userId: number, consultaId: number) {
    const user = userById(userId);
    const consulta = consultas.find((c) => c.id === consultaId);
    if (!consulta) throw new ApiError(404, "Consulta não encontrada.");
    if (consulta.medicoId !== user.medicoId) throw new ApiError(403, "Consulta de outro médico.");
    consulta.status = "Confirmada";
  },

  concluirConsulta(userId: number, consultaId: number) {
    const user = userById(userId);
    const consulta = consultas.find((c) => c.id === consultaId);
    if (!consulta) throw new ApiError(404, "Consulta não encontrada.");
    if (consulta.medicoId !== user.medicoId) throw new ApiError(403, "Consulta de outro médico.");
    consulta.status = "Concluida";
  },

  criarProntuario(
    userId: number,
    consultaId: number,
    data: { diagnostico: string; cid?: string; prescricao?: string; observacoes?: string; retornoRecomendado?: string }
  ): Prontuario {
    const user = userById(userId);
    const consulta = consultas.find((c) => c.id === consultaId);
    if (!consulta) throw new ApiError(404, "Consulta não encontrada.");
    if (consulta.medicoId !== user.medicoId) throw new ApiError(403, "Consulta de outro médico.");

    const prontuario: Prontuario = {
      id: nextProntuarioId++,
      consultaId,
      diagnostico: data.diagnostico,
      cid: data.cid ?? null,
      prescricao: data.prescricao ?? null,
      observacoes: data.observacoes ?? null,
      retornoRecomendado: data.retornoRecomendado ?? null,
      criadoEm: new Date().toISOString(),
      atualizadoEm: null,
    };
    prontuarios.push(prontuario);
    consulta.status = "Concluida";
    return prontuario;
  },

  getProntuario(consultaId: number): Prontuario {
    const prontuario = prontuarios.find((p) => p.consultaId === consultaId);
    if (!prontuario) throw new ApiError(404, "Prontuário não encontrado.");
    return prontuario;
  },

  getDashboard(_userId: number) {
    const total = consultas.length;
    const porStatus: Record<string, number> = {};
    for (const c of consultas) porStatus[c.status] = (porStatus[c.status] ?? 0) + 1;

    const concluidas = porStatus["Concluida"] ?? 0;
    const taxaConclusao = total > 0 ? Math.round((concluidas / total) * 100) : 0;

    const porEspecialidadeMap = new Map<string, { total: number; concluidas: number }>();
    for (const c of consultas) {
      const medico = medicos.find((m) => m.id === c.medicoId);
      const esp = medico?.especialidade ?? "Desconhecida";
      const entry = porEspecialidadeMap.get(esp) ?? { total: 0, concluidas: 0 };
      entry.total++;
      if (c.status === "Concluida") entry.concluidas++;
      porEspecialidadeMap.set(esp, entry);
    }
    const porEspecialidade = Array.from(porEspecialidadeMap.entries()).map(([especialidade, v]) => ({
      especialidade,
      total: v.total,
      concluidas: v.concluidas,
    }));

    const topMedicosMap = new Map<string, number>();
    for (const c of consultas) {
      if (c.status !== "Concluida") continue;
      const medico = medicos.find((m) => m.id === c.medicoId);
      const nome = medico?.nome ?? "Desconhecido";
      topMedicosMap.set(nome, (topMedicosMap.get(nome) ?? 0) + 1);
    }
    const topMedicos = Array.from(topMedicosMap.entries())
      .map(([medico, concluidas]) => ({ medico, concluidas }))
      .sort((a, b) => b.concluidas - a.concluidas)
      .slice(0, 5);

    const volumeDiario: { data: string; total: number }[] = [];
    const today = new Date();
    for (let i = 6; i >= 0; i--) {
      const day = new Date(today);
      day.setDate(day.getDate() - i);
      const dataStr = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
      const totalDia = consultas.filter((c) => sameDay(new Date(c.dataHora), day)).length;
      volumeDiario.push({ data: dataStr, total: totalDia });
    }

    return { total, porStatus, taxaConclusao, porEspecialidade, topMedicos, volumeDiario };
  },

  getAdminConsultas() {
    return [...consultas]
      .sort((a, b) => new Date(b.dataHora).getTime() - new Date(a.dataHora).getTime())
      .map(denormalizeForAdmin);
  },

  getAdminPacientes(): Paciente[] {
    return [...pacientes];
  },

  createMedico(input: { nome: string; crm: string; email: string; senha: string; especialidadeId: number; duracaoConsultaMinutos: number }) {
    const especialidade = especialidades.find((e) => e.id === input.especialidadeId);
    if (!especialidade) throw new ApiError(400, "Especialidade inválida.");

    const medico: Medico = {
      id: nextMedicoId++,
      nome: input.nome,
      crm: input.crm,
      especialidade: especialidade.nome,
      especialidadeId: especialidade.id,
      duracaoConsultaMinutos: input.duracaoConsultaMinutos,
    };
    medicos.push(medico);
    users.push({ id: nextUserId++, nome: input.nome, email: input.email, senha: input.senha, role: "medico", medicoId: medico.id });
    return medico;
  },

  createEspecialidade(nome: string): Especialidade {
    const especialidade: Especialidade = { id: nextEspecialidadeId++, nome };
    especialidades.push(especialidade);
    return especialidade;
  },

  userIdFromToken(token: string | null): number {
    if (!token) throw new ApiError(401, "Token ausente.");
    try {
      const payload = JSON.parse(atob(token.split(".")[1]));
      return payload.sub;
    } catch {
      throw new ApiError(401, "Token inválido.");
    }
  },
};
