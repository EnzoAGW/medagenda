const BASE = "/api";

async function req<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `HTTP ${res.status}`);
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

// ── AUTH ──────────────────────────────────────────────────────────────────────

export interface LoginResponse {
  token: string;
  role: string;
  nome: string;
  id: number;
}

export const login = (email: string, senha: string) =>
  req<LoginResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, senha }),
  });

export const register = (nome: string, email: string, senha: string) =>
  req("/auth/register", {
    method: "POST",
    body: JSON.stringify({ nome, email, senha }),
  });

export const forgotPassword = (email: string) =>
  req<{ message: string; token?: string }>("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });

export const resetPassword = (token: string, novaSenha: string) =>
  req<{ message: string }>("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({ token, novaSenha }),
  });

// ── ESPECIALIDADES ─────────────────────────────────────────────────────────────

export interface Especialidade {
  id: number;
  nome: string;
}

export const getEspecialidades = () => req<Especialidade[]>("/especialidades");

// ── MÉDICOS ────────────────────────────────────────────────────────────────────

export interface Medico {
  id: number;
  nome: string;
  crm: string;
  especialidade: string;
  especialidadeId: number;
  duracaoConsultaMinutos: number;
}

export const getMedicos = (especialidadeId?: number) =>
  req<Medico[]>(`/medicos${especialidadeId ? `?especialidadeId=${especialidadeId}` : ""}`);

export const getDisponibilidade = (medicoId: number, data: string) =>
  req<string[]>(`/medicos/${medicoId}/disponibilidade?data=${data}`);

// ── CONSULTAS ─────────────────────────────────────────────────────────────────

export interface Consulta {
  id: number;
  dataHora: string;
  status: string;
  observacoes: string | null;
  medico: string;
  especialidade: string;
}

export const getConsultas = (token: string) =>
  req<Consulta[]>("/consultas", {}, token);

export const agendarConsulta = (
  token: string,
  medicoId: number,
  dataHora: string,
  observacoes?: string
) =>
  req("/consultas", {
    method: "POST",
    body: JSON.stringify({ medicoId, dataHora, observacoes }),
  }, token);

export const cancelarConsulta = (token: string, id: number) =>
  req(`/consultas/${id}`, { method: "DELETE" }, token);

// ── MÉDICO DASHBOARD ──────────────────────────────────────────────────────────

export interface ConsultaMedico {
  id: number;
  dataHora: string;
  status: string;
  observacoes: string | null;
  paciente: string;
}

export const getConsultasMedico = (token: string) =>
  req<ConsultaMedico[]>("/medico/consultas", {}, token);

export const confirmarConsulta = (token: string, id: number) =>
  req(`/consultas/${id}/confirmar`, { method: "PUT" }, token);

export const concluirConsulta = (token: string, id: number) =>
  req(`/consultas/${id}/concluir`, { method: "PUT" }, token);

// ── PRONTUÁRIO ────────────────────────────────────────────────────────────────

export interface Prontuario {
  id: number;
  diagnostico: string;
  cid: string | null;
  prescricao: string | null;
  observacoes: string | null;
  retornoRecomendado: string | null;
  criadoEm: string;
  atualizadoEm: string | null;
}

export interface ProntuarioInput {
  diagnostico: string;
  cid?: string;
  prescricao?: string;
  observacoes?: string;
  retornoRecomendado?: string;
}

export const criarProntuario = (token: string, consultaId: number, data: ProntuarioInput) =>
  req<Prontuario>(`/consultas/${consultaId}/prontuario`, {
    method: "POST",
    body: JSON.stringify(data),
  }, token);

export const getProntuario = (token: string, consultaId: number) =>
  req<Prontuario>(`/consultas/${consultaId}/prontuario`, {}, token);

// ── DASHBOARD ─────────────────────────────────────────────────────────────────

export interface Dashboard {
  total: number;
  porStatus: Record<string, number>;
  taxaConclusao: number;
  porEspecialidade: { especialidade: string; total: number; concluidas: number }[];
  topMedicos: { medico: string; concluidas: number }[];
  volumeDiario: { data: string; total: number }[];
}

export const getDashboard = (token: string) =>
  req<Dashboard>("/admin/dashboard", {}, token);
