"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/store/auth";
import {
  getEspecialidades,
  getMedicos,
  getDisponibilidade,
  agendarConsulta,
  type Especialidade,
  type Medico,
} from "@/lib/api";

const STEPS = ["Especialidade", "Médico e data", "Horário", "Confirmar"];

export default function AgendamentoPage() {
  const { token } = useAuth();
  const router = useRouter();

  const [especialidades, setEspecialidades] = useState<Especialidade[]>([]);
  const [medicos, setMedicos] = useState<Medico[]>([]);
  const [slots, setSlots] = useState<string[]>([]);

  const [especialidade, setEspecialidade] = useState<Especialidade | null>(null);
  const [medico, setMedico] = useState<Medico | null>(null);
  const [data, setData] = useState("");
  const [horario, setHorario] = useState("");
  const [observacoes, setObservacoes] = useState("");

  const [loading, setLoading] = useState(false);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [error, setError] = useState("");

  const step =
    !especialidade ? 0
    : !medico || !data ? 1
    : !horario ? 2
    : 3;

  useEffect(() => {
    if (!token) { router.replace("/login"); return; }
    getEspecialidades().then(setEspecialidades);
  }, [token, router]);

  useEffect(() => {
    if (!especialidade) return;
    getMedicos(especialidade.id).then(setMedicos);
    setMedico(null);
    setData("");
    setHorario("");
    setSlots([]);
  }, [especialidade]);

  useEffect(() => {
    if (!medico || !data) return;
    setHorario("");
    setSlotsLoading(true);
    getDisponibilidade(medico.id, data)
      .then(setSlots)
      .finally(() => setSlotsLoading(false));
  }, [medico, data]);

  async function handleAgendar() {
    if (!token || !medico || !data || !horario) return;
    setLoading(true);
    setError("");
    try {
      const [h, m] = horario.split(":").map(Number);
      const dt = new Date(data);
      dt.setHours(h, m, 0, 0);
      await agendarConsulta(token, medico.id, dt.toISOString(), observacoes || undefined);
      router.replace("/consultas");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao agendar.");
    } finally {
      setLoading(false);
    }
  }

  const today = new Date().toISOString().split("T")[0];

  return (
    <div className="min-h-screen bg-surface">
      {/* Header */}
      <header className="bg-white border-b border-border sticky top-0 z-10">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 h-16 flex items-center gap-4">
          <button
            onClick={() => router.back()}
            className="w-9 h-9 rounded-xl border border-border flex items-center justify-center text-ink-muted hover:text-ink hover:border-ink-subtle transition-colors"
            aria-label="Voltar"
          >
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
              <path fillRule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" clipRule="evenodd" />
            </svg>
          </button>
          <h1 className="font-semibold text-ink">Nova consulta</h1>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
        {/* Stepper */}
        <nav aria-label="Progresso do agendamento" className="mb-8">
          <ol className="flex items-center gap-0">
            {STEPS.map((label, i) => {
              const done = i < step;
              const active = i === step;
              return (
                <li key={label} className="flex items-center flex-1 last:flex-none">
                  <div className="flex flex-col items-center">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-colors ${
                      done ? "bg-brand border-brand text-white"
                      : active ? "border-brand text-brand bg-white"
                      : "border-border text-ink-subtle bg-white"
                    }`} aria-current={active ? "step" : undefined}>
                      {done
                        ? <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg>
                        : i + 1
                      }
                    </div>
                    <span className={`text-xs mt-1.5 font-medium whitespace-nowrap hidden sm:block ${active ? "text-brand" : done ? "text-ink" : "text-ink-subtle"}`}>
                      {label}
                    </span>
                  </div>
                  {i < STEPS.length - 1 && (
                    <div className={`flex-1 h-0.5 mx-2 mb-5 ${done ? "bg-brand" : "bg-border"}`} aria-hidden="true" />
                  )}
                </li>
              );
            })}
          </ol>
        </nav>

        {error && (
          <div role="alert" className="mb-6 flex items-center gap-3 bg-crit-light border border-crit/20 text-crit text-sm rounded-xl px-4 py-3">
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5 shrink-0">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414z" clipRule="evenodd" />
            </svg>
            {error}
          </div>
        )}

        <div className="space-y-4">
          {/* Step 1 — Especialidade */}
          <Section title="1. Especialidade" done={step > 0}>
            {step > 0 && especialidade ? (
              <div className="flex items-center justify-between">
                <Chip label={especialidade.nome} active />
                <button onClick={() => { setEspecialidade(null); }} className="text-sm text-brand hover:underline">Alterar</button>
              </div>
            ) : (
              <fieldset>
                <legend className="sr-only">Selecione uma especialidade</legend>
                <div className="flex flex-wrap gap-2">
                  {especialidades.map((e) => (
                    <button
                      key={e.id}
                      type="button"
                      onClick={() => setEspecialidade(e)}
                      className="px-4 py-2 min-h-[40px] rounded-xl text-sm font-medium border border-border bg-white text-ink hover:border-brand hover:text-brand transition-colors"
                    >
                      {e.nome}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}
          </Section>

          {/* Step 2 — Médico + Data */}
          {especialidade && (
            <Section title="2. Médico e data" done={step > 1}>
              {step > 1 && medico && data ? (
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-ink">{medico.nome}</p>
                    <p className="text-sm text-ink-muted">{new Date(data + "T12:00:00").toLocaleDateString("pt-BR", { dateStyle: "long" })}</p>
                  </div>
                  <button onClick={() => { setMedico(null); setData(""); setHorario(""); }} className="text-sm text-brand hover:underline">Alterar</button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <label htmlFor="medico" className="block text-sm font-medium text-ink mb-1.5">Médico</label>
                    <select
                      id="medico"
                      value={medico?.id ?? ""}
                      onChange={(e) => {
                        const found = medicos.find((m) => m.id === Number(e.target.value)) ?? null;
                        setMedico(found);
                        setHorario("");
                      }}
                      className="w-full border border-border rounded-xl px-4 py-3 text-sm text-ink bg-white focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                    >
                      <option value="">Selecione um médico</option>
                      {medicos.map((m) => (
                        <option key={m.id} value={m.id}>{m.nome} — CRM {m.crm}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="data" className="block text-sm font-medium text-ink mb-1.5">Data da consulta</label>
                    <input
                      id="data"
                      type="date"
                      min={today}
                      value={data}
                      onChange={(e) => setData(e.target.value)}
                      className="w-full border border-border rounded-xl px-4 py-3 text-sm text-ink bg-white focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                    />
                  </div>
                </div>
              )}
            </Section>
          )}

          {/* Step 3 — Horário */}
          {especialidade && medico && data && (
            <Section title="3. Horário disponível" done={step > 2}>
              {step > 2 && horario ? (
                <div className="flex items-center justify-between">
                  <Chip label={horario} active />
                  <button onClick={() => setHorario("")} className="text-sm text-brand hover:underline">Alterar</button>
                </div>
              ) : slotsLoading ? (
                <p className="text-sm text-ink-muted">Verificando disponibilidade...</p>
              ) : slots.length === 0 ? (
                <div className="flex items-center gap-2 text-sm text-warn bg-warn-light rounded-xl px-4 py-3">
                  <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5 shrink-0">
                    <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                  Nenhum horário disponível para esta data.
                </div>
              ) : (
                <fieldset>
                  <legend className="sr-only">Selecione um horário</legend>
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                    {slots.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setHorario(s)}
                        className={`min-h-[44px] rounded-xl text-sm font-medium border transition-colors ${
                          horario === s
                            ? "bg-brand border-brand text-white"
                            : "border-border bg-white text-ink hover:border-brand hover:text-brand"
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </fieldset>
              )}
            </Section>
          )}

          {/* Step 4 — Confirmação */}
          {horario && (
            <Section title="4. Confirmar" done={false}>
              <div className="bg-brand-light rounded-xl p-4 mb-4 space-y-2">
                <Row label="Especialidade" value={especialidade!.nome} />
                <Row label="Médico" value={medico!.nome} />
                <Row label="Data" value={new Date(data + "T12:00:00").toLocaleDateString("pt-BR", { dateStyle: "long" })} />
                <Row label="Horário" value={horario} />
              </div>

              <div className="mb-4">
                <label htmlFor="obs" className="block text-sm font-medium text-ink mb-1.5">
                  Observações <span className="text-ink-muted font-normal">(opcional)</span>
                </label>
                <textarea
                  id="obs"
                  rows={3}
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  placeholder="Descreva brevemente o motivo da consulta..."
                  className="w-full border border-border rounded-xl px-4 py-3 text-sm text-ink bg-white resize-none focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                />
              </div>

              <button
                onClick={handleAgendar}
                disabled={loading}
                className="w-full min-h-[48px] bg-brand hover:bg-brand-dark text-white font-semibold rounded-xl transition-colors disabled:opacity-60"
                aria-busy={loading}
              >
                {loading ? "Agendando..." : "Confirmar agendamento"}
              </button>
            </Section>
          )}
        </div>
      </main>
    </div>
  );
}

function Section({ title, done, children }: { title: string; done: boolean; children: React.ReactNode }) {
  return (
    <section className={`bg-white rounded-2xl border transition-colors p-5 ${done ? "border-brand/30" : "border-border"}`}>
      <h2 className="text-sm font-semibold text-ink mb-4">{title}</h2>
      {children}
    </section>
  );
}

function Chip({ label, active }: { label: string; active: boolean }) {
  return (
    <span className={`inline-flex items-center px-3 py-1.5 rounded-full text-sm font-medium ${active ? "bg-brand text-white" : "bg-surface text-ink"}`}>
      {label}
    </span>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-ink-muted">{label}</span>
      <span className="font-semibold text-ink">{value}</span>
    </div>
  );
}
