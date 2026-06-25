"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/store/auth";
import { getEspecialidades, getMedicos, getDisponibilidade, type Especialidade, type Medico } from "@/lib/api";

const BASE = "/api";

async function req<T>(path: string, opts: RequestInit, token: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...opts,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...opts.headers },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
  return body as T;
}

interface ConsultaAdmin { id: number; dataHora: string; status: string; paciente: string; medico: string; }
interface Paciente { id: number; nome: string; email: string; }

type StatusKey = "Agendada" | "Confirmada" | "Cancelada" | "Concluida";

const STATUS_CONFIG: Record<StatusKey, { icon: string; classes: string; label: string }> = {
  Agendada:  { label: "Agendada",  icon: "M12 6v6l4 2m-4-8a8 8 0 100 16 8 8 0 000-16z", classes: "bg-warn-light text-warn" },
  Confirmada:{ label: "Confirmada",icon: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z", classes: "bg-ok-light text-ok" },
  Cancelada: { label: "Cancelada", icon: "M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z", classes: "bg-crit-light text-crit" },
  Concluida: { label: "Concluída", icon: "M5 13l4 4L19 7", classes: "bg-surface-alt text-ink-muted" },
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status as StatusKey] ?? STATUS_CONFIG.Concluida;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full ${cfg.classes}`}>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5">
        <path d={cfg.icon} />
      </svg>
      {cfg.label}
    </span>
  );
}

type Tab = "consultas" | "agendar" | "medicos" | "especialidades";

const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: "consultas",      label: "Consultas",        icon: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" },
  { key: "agendar",        label: "Agendar consulta", icon: "M12 4v16m8-8H4" },
  { key: "medicos",        label: "Médicos",          icon: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" },
  { key: "especialidades", label: "Especialidades",   icon: "M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" },
];

export default function AdminPage() {
  const { token, clear } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("consultas");

  const [consultas, setConsultas] = useState<ConsultaAdmin[]>([]);
  const [loadingConsultas, setLoadingConsultas] = useState(true);

  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [especialidades, setEspecialidades] = useState<Especialidade[]>([]);
  const [medicos, setMedicos] = useState<Medico[]>([]);
  const [slots, setSlots] = useState<string[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);

  const [agPaciente, setAgPaciente] = useState("");
  const [agEsp, setAgEsp] = useState<Especialidade | null>(null);
  const [agMedico, setAgMedico] = useState("");
  const [agData, setAgData] = useState("");
  const [agHorario, setAgHorario] = useState("");
  const [agObs, setAgObs] = useState("");
  const [agMsg, setAgMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [agLoading, setAgLoading] = useState(false);

  const [medNome, setMedNome] = useState(""); const [medCRM, setMedCRM] = useState("");
  const [medEmail, setMedEmail] = useState(""); const [medSenha, setMedSenha] = useState("");
  const [medEsp, setMedEsp] = useState(""); const [medLoading, setMedLoading] = useState(false);
  const [medMsg, setMedMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [espNome, setEspNome] = useState(""); const [espLoading, setEspLoading] = useState(false);
  const [espMsg, setEspMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (!token) { router.replace("/login"); return; }
    if (tab === "consultas") {
      setLoadingConsultas(true);
      req<ConsultaAdmin[]>("/admin/consultas", {}, token).then(setConsultas).finally(() => setLoadingConsultas(false));
    }
    if (tab === "agendar" || tab === "medicos" || tab === "especialidades") {
      getEspecialidades().then(setEspecialidades);
    }
    if (tab === "agendar") {
      req<Paciente[]>("/admin/pacientes", {}, token).then(setPacientes);
    }
  }, [token, tab, router]);

  useEffect(() => {
    if (!agEsp) return;
    getMedicos(agEsp.id).then(setMedicos);
    setAgMedico(""); setAgData(""); setAgHorario(""); setSlots([]);
  }, [agEsp]);

  useEffect(() => {
    if (!agMedico || !agData) return;
    setAgHorario("");
    setSlotsLoading(true);
    getDisponibilidade(Number(agMedico), agData).then(setSlots).finally(() => setSlotsLoading(false));
  }, [agMedico, agData]);

  async function handleAgendar(e: React.FormEvent) {
    e.preventDefault();
    if (!token || !agPaciente || !agMedico || !agData || !agHorario) return;
    setAgLoading(true); setAgMsg(null);
    try {
      const [h, m] = agHorario.split(":").map(Number);
      const dt = new Date(agData); dt.setHours(h, m, 0, 0);
      await req("/admin/consultas", { method: "POST", body: JSON.stringify({ pacienteId: Number(agPaciente), medicoId: Number(agMedico), dataHora: dt.toISOString(), observacoes: agObs || null }) }, token);
      setAgMsg({ type: "ok", text: "Consulta agendada com sucesso." });
      setAgPaciente(""); setAgEsp(null); setAgMedico(""); setAgData(""); setAgHorario(""); setAgObs(""); setSlots([]);
      req<ConsultaAdmin[]>("/admin/consultas", {}, token).then(setConsultas);
    } catch (err) {
      setAgMsg({ type: "err", text: err instanceof Error ? err.message : "Erro ao agendar." });
    } finally { setAgLoading(false); }
  }

  async function handleAddMedico(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setMedLoading(true); setMedMsg(null);
    try {
      await req("/admin/medicos", { method: "POST", body: JSON.stringify({ nome: medNome, crm: medCRM, email: medEmail, senha: medSenha, especialidadeId: Number(medEsp) }) }, token);
      setMedMsg({ type: "ok", text: "Médico cadastrado com sucesso." });
      setMedNome(""); setMedCRM(""); setMedEmail(""); setMedSenha(""); setMedEsp("");
    } catch (err) {
      setMedMsg({ type: "err", text: err instanceof Error ? err.message : "Erro ao cadastrar." });
    } finally { setMedLoading(false); }
  }

  async function handleAddEsp(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setEspLoading(true); setEspMsg(null);
    try {
      await req("/admin/especialidades", { method: "POST", body: JSON.stringify({ nome: espNome }) }, token);
      setEspMsg({ type: "ok", text: "Especialidade criada com sucesso." });
      setEspNome("");
      getEspecialidades().then(setEspecialidades);
    } catch (err) {
      setEspMsg({ type: "err", text: err instanceof Error ? err.message : "Erro ao criar." });
    } finally { setEspLoading(false); }
  }

  const today = new Date().toISOString().split("T")[0];

  return (
    <div className="min-h-screen bg-surface">
      {/* Header */}
      <header className="bg-white border-b border-border sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-brand-light flex items-center justify-center" aria-hidden="true">
              <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4 text-brand">
                <path fillRule="evenodd" d="M11.49 3.17c-.38-1.56-2.6-1.56-2.98 0a1.532 1.532 0 01-2.286.948c-1.372-.836-2.942.734-2.106 2.106.54.886.061 2.042-.947 2.287-1.561.379-1.561 2.6 0 2.978a1.532 1.532 0 01.947 2.287c-.836 1.372.734 2.942 2.106 2.106a1.532 1.532 0 012.287.947c.379 1.561 2.6 1.561 2.978 0a1.533 1.533 0 012.287-.947c1.372.836 2.942-.734 2.106-2.106a1.533 1.533 0 01.947-2.287c1.561-.379 1.561-2.6 0-2.978a1.532 1.532 0 01-.947-2.287c.836-1.372-.734-2.942-2.106-2.106a1.532 1.532 0 01-2.287-.947zM10 13a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd" />
              </svg>
            </div>
            <div>
              <p className="font-bold text-ink leading-tight">MedAgenda</p>
              <p className="text-xs text-ink-muted leading-tight">Painel administrativo</p>
            </div>
          </div>
          <button onClick={() => { clear(); router.replace("/login"); }} className="text-sm text-ink-muted hover:text-ink" aria-label="Sair da conta">
            Sair
          </button>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        {/* Tabs */}
        <nav aria-label="Seções do painel" className="flex gap-1 mb-8 bg-white border border-border rounded-2xl p-1.5">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              aria-current={tab === t.key ? "page" : undefined}
              className={`flex-1 flex items-center justify-center gap-2 min-h-[40px] px-3 rounded-xl text-sm font-medium transition-colors ${
                tab === t.key
                  ? "bg-brand text-white shadow-sm"
                  : "text-ink-muted hover:text-ink hover:bg-surface"
              }`}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 shrink-0">
                <path d={t.icon} />
              </svg>
              <span className="hidden sm:inline">{t.label}</span>
            </button>
          ))}
        </nav>

        {/* ── Consultas ── */}
        {tab === "consultas" && (
          <div>
            <div className="flex items-center justify-between mb-5">
              <h1 className="text-xl font-bold text-ink">Todas as consultas</h1>
              <span className="text-sm text-ink-muted">{consultas.length} registros</span>
            </div>
            {loadingConsultas && (
              <div className="space-y-2">
                {[1,2,3,4].map(i => <div key={i} className="bg-white rounded-2xl border border-border h-16 animate-pulse" />)}
              </div>
            )}
            <ul className="space-y-2">
              {consultas.map((c) => (
                <li key={c.id} className="bg-white rounded-2xl border border-border px-5 py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink truncate">
                      {c.paciente}
                      <span className="font-normal text-ink-muted mx-1.5">→</span>
                      {c.medico}
                    </p>
                    <p className="text-xs text-ink-muted mt-0.5">
                      {new Date(c.dataHora).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
                    </p>
                  </div>
                  <StatusBadge status={c.status} />
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* ── Agendar ── */}
        {tab === "agendar" && (
          <div className="max-w-xl">
            <h1 className="text-xl font-bold text-ink mb-6">Agendar consulta</h1>
            <Feedback msg={agMsg} />
            <form onSubmit={handleAgendar} className="space-y-4">

              <Card title="1. Paciente">
                <label htmlFor="ag-paciente" className="block text-sm font-medium text-ink mb-1.5">Selecione o paciente</label>
                <select id="ag-paciente" required value={agPaciente} onChange={e => setAgPaciente(e.target.value)}
                  className="w-full border border-border rounded-xl px-4 py-3 text-sm text-ink bg-white focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20">
                  <option value="">Selecione...</option>
                  {pacientes.map(p => <option key={p.id} value={p.id}>{p.nome} — {p.email}</option>)}
                </select>
              </Card>

              <Card title="2. Especialidade">
                <fieldset><legend className="sr-only">Especialidade</legend>
                  <div className="flex flex-wrap gap-2">
                    {especialidades.map(e => (
                      <button type="button" key={e.id} onClick={() => setAgEsp(e)}
                        className={`px-4 py-2 min-h-[40px] rounded-xl text-sm font-medium border transition-colors ${agEsp?.id === e.id ? "bg-brand border-brand text-white" : "border-border bg-white text-ink hover:border-brand"}`}>
                        {e.nome}
                      </button>
                    ))}
                  </div>
                </fieldset>
              </Card>

              {agEsp && (
                <Card title="3. Médico e data">
                  <div className="space-y-4">
                    <div>
                      <label htmlFor="ag-medico" className="block text-sm font-medium text-ink mb-1.5">Médico</label>
                      <select id="ag-medico" required value={agMedico} onChange={e => setAgMedico(e.target.value)}
                        className="w-full border border-border rounded-xl px-4 py-3 text-sm text-ink bg-white focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20">
                        <option value="">Selecione...</option>
                        {medicos.map(m => <option key={m.id} value={m.id}>{m.nome} — {m.crm}</option>)}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="ag-data" className="block text-sm font-medium text-ink mb-1.5">Data</label>
                      <input id="ag-data" type="date" min={today} required value={agData} onChange={e => setAgData(e.target.value)}
                        className="w-full border border-border rounded-xl px-4 py-3 text-sm text-ink bg-white focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20" />
                    </div>
                  </div>
                </Card>
              )}

              {agMedico && agData && (
                <Card title="4. Horário">
                  {slotsLoading
                    ? <p className="text-sm text-ink-muted">Verificando disponibilidade...</p>
                    : slots.length === 0
                    ? <p className="text-sm text-warn bg-warn-light rounded-xl px-4 py-3">Nenhum horário disponível.</p>
                    : (
                      <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 mb-4">
                        {slots.map(s => (
                          <button type="button" key={s} onClick={() => setAgHorario(s)}
                            className={`min-h-[44px] rounded-xl text-sm font-medium border transition-colors ${agHorario === s ? "bg-brand border-brand text-white" : "border-border bg-white text-ink hover:border-brand"}`}>
                            {s}
                          </button>
                        ))}
                      </div>
                    )
                  }
                  {agHorario && (
                    <div>
                      <label htmlFor="ag-obs" className="block text-sm font-medium text-ink mb-1.5">Observações <span className="text-ink-muted font-normal">(opcional)</span></label>
                      <textarea id="ag-obs" rows={2} value={agObs} onChange={e => setAgObs(e.target.value)}
                        placeholder="Motivo da consulta..."
                        className="w-full border border-border rounded-xl px-4 py-3 text-sm text-ink bg-white resize-none focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20" />
                    </div>
                  )}
                </Card>
              )}

              {agHorario && (
                <SubmitBtn loading={agLoading} label="Confirmar agendamento" />
              )}
            </form>
          </div>
        )}

        {/* ── Médicos ── */}
        {tab === "medicos" && (
          <div className="max-w-md">
            <h1 className="text-xl font-bold text-ink mb-6">Cadastrar médico</h1>
            <Feedback msg={medMsg} />
            <form onSubmit={handleAddMedico} className="bg-white rounded-2xl border border-border p-6 space-y-5">
              <Field id="med-nome" label="Nome completo" value={medNome} onChange={setMedNome} required />
              <Field id="med-crm" label="CRM" value={medCRM} onChange={setMedCRM} required placeholder="SP-123456" />
              <Field id="med-email" label="E-mail" type="email" value={medEmail} onChange={setMedEmail} required />
              <Field id="med-senha" label="Senha" type="password" value={medSenha} onChange={setMedSenha} required />
              <div>
                <label htmlFor="med-esp" className="block text-sm font-medium text-ink mb-1.5">Especialidade</label>
                <select id="med-esp" required value={medEsp} onChange={e => setMedEsp(e.target.value)}
                  className="w-full border border-border rounded-xl px-4 py-3 text-sm text-ink bg-white focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20">
                  <option value="">Selecione...</option>
                  {especialidades.map(e => <option key={e.id} value={e.id}>{e.nome}</option>)}
                </select>
              </div>
              <SubmitBtn loading={medLoading} label="Cadastrar médico" />
            </form>
          </div>
        )}

        {/* ── Especialidades ── */}
        {tab === "especialidades" && (
          <div className="max-w-md">
            <h1 className="text-xl font-bold text-ink mb-6">Especialidades</h1>
            <Feedback msg={espMsg} />
            <form onSubmit={handleAddEsp} className="bg-white rounded-2xl border border-border p-6 space-y-5 mb-6">
              <Field id="esp-nome" label="Nome da especialidade" value={espNome} onChange={setEspNome} required placeholder="Ex: Neurologia" />
              <SubmitBtn loading={espLoading} label="Criar especialidade" />
            </form>
            <p className="text-xs font-bold uppercase tracking-widest text-ink-muted mb-3">Cadastradas</p>
            <ul className="space-y-2">
              {especialidades.map(e => (
                <li key={e.id} className="bg-white rounded-xl border border-border px-4 py-3 flex items-center gap-3">
                  <div className="w-2 h-2 rounded-full bg-brand shrink-0" aria-hidden="true" />
                  <span className="text-sm text-ink">{e.nome}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Shared components ────────────────────────────────────────────────────── */

function Field({ id, label, value, onChange, type = "text", required = false, placeholder = "" }: {
  id: string; label: string; value: string; onChange: (v: string) => void; type?: string; required?: boolean; placeholder?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-ink mb-1.5">{label}</label>
      <input id={id} type={type} required={required} value={value} placeholder={placeholder}
        onChange={e => onChange(e.target.value)}
        className="w-full border border-border rounded-xl px-4 py-3 text-sm text-ink bg-white focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20" />
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-2xl border border-border p-5">
      <h2 className="text-sm font-semibold text-ink mb-4">{title}</h2>
      {children}
    </div>
  );
}

function SubmitBtn({ loading, label }: { loading: boolean; label: string }) {
  return (
    <button type="submit" disabled={loading} aria-busy={loading}
      className="w-full min-h-[48px] bg-brand hover:bg-brand-dark text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-60">
      {loading ? "Aguarde..." : label}
    </button>
  );
}

function Feedback({ msg }: { msg: { type: "ok" | "err"; text: string } | null }) {
  if (!msg) return null;
  const isOk = msg.type === "ok";
  return (
    <div role="alert" className={`mb-4 flex items-center gap-3 text-sm rounded-xl px-4 py-3 border ${isOk ? "bg-ok-light text-ok border-ok/20" : "bg-crit-light text-crit border-crit/20"}`}>
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5 shrink-0">
        {isOk
          ? <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
          : <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414z" clipRule="evenodd" />
        }
      </svg>
      {msg.text}
    </div>
  );
}
