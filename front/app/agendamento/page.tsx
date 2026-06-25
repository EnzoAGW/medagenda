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

export default function AgendamentoPage() {
  const { token } = useAuth();
  const router = useRouter();

  const [especialidades, setEspecialidades] = useState<Especialidade[]>([]);
  const [medicos, setMedicos] = useState<Medico[]>([]);
  const [slots, setSlots] = useState<string[]>([]);

  const [especialidadeId, setEspecialidadeId] = useState<number | null>(null);
  const [medicoId, setMedicoId] = useState<number | null>(null);
  const [data, setData] = useState("");
  const [horario, setHorario] = useState("");
  const [observacoes, setObservacoes] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) { router.replace("/login"); return; }
    getEspecialidades().then(setEspecialidades);
  }, [token, router]);

  useEffect(() => {
    if (!especialidadeId) return;
    getMedicos(especialidadeId).then(setMedicos);
    setMedicoId(null);
    setData("");
    setHorario("");
    setSlots([]);
  }, [especialidadeId]);

  useEffect(() => {
    if (!medicoId || !data) return;
    setHorario("");
    getDisponibilidade(medicoId, data).then(setSlots);
  }, [medicoId, data]);

  async function handleAgendar() {
    if (!token || !medicoId || !data || !horario) return;
    setLoading(true);
    setError("");
    try {
      const [h, m] = horario.split(":").map(Number);
      const dt = new Date(data);
      dt.setHours(h, m, 0, 0);
      await agendarConsulta(token, medicoId, dt.toISOString(), observacoes || undefined);
      router.replace("/consultas");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao agendar.");
    } finally {
      setLoading(false);
    }
  }

  const today = new Date().toISOString().split("T")[0];

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center gap-3">
        <button onClick={() => router.back()} className="text-slate-400 hover:text-slate-700 text-sm">
          ← Voltar
        </button>
        <span className="font-bold text-slate-800">Nova consulta</span>
      </header>

      <main className="max-w-lg mx-auto px-4 py-8 space-y-6">
        {error && (
          <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {error}
          </div>
        )}

        {/* Step 1 — Especialidade */}
        <section className="bg-white rounded-xl border border-slate-200 p-5">
          <p className="text-xs font-bold uppercase tracking-widest text-blue-500 mb-3">
            1. Especialidade
          </p>
          <div className="flex flex-wrap gap-2">
            {especialidades.map((e) => (
              <button
                key={e.id}
                onClick={() => setEspecialidadeId(e.id)}
                className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                  especialidadeId === e.id
                    ? "bg-blue-600 text-white border-blue-600"
                    : "border-slate-300 text-slate-700 hover:border-blue-400"
                }`}
              >
                {e.nome}
              </button>
            ))}
          </div>
        </section>

        {/* Step 2 — Médico + Data */}
        {especialidadeId && (
          <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <p className="text-xs font-bold uppercase tracking-widest text-blue-500">
              2. Médico e data
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Médico</label>
              <select
                value={medicoId ?? ""}
                onChange={(e) => setMedicoId(Number(e.target.value))}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              >
                <option value="">Selecione um médico</option>
                {medicos.map((m) => (
                  <option key={m.id} value={m.id}>{m.nome} — {m.crm}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Data</label>
              <input
                type="date"
                min={today}
                value={data}
                onChange={(e) => setData(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </div>
          </section>
        )}

        {/* Step 3 — Horário */}
        {medicoId && data && (
          <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <p className="text-xs font-bold uppercase tracking-widest text-blue-500">
              3. Horário disponível
            </p>
            {slots.length === 0 ? (
              <p className="text-sm text-slate-400">Nenhum horário disponível para esta data.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {slots.map((s) => (
                  <button
                    key={s}
                    onClick={() => setHorario(s)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ${
                      horario === s
                        ? "bg-blue-600 text-white border-blue-600"
                        : "border-slate-300 text-slate-700 hover:border-blue-400"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            {horario && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Observações (opcional)
                </label>
                <textarea
                  rows={2}
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  placeholder="Descreva brevemente o motivo da consulta..."
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </div>
            )}
          </section>
        )}

        {horario && (
          <button
            onClick={handleAgendar}
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-xl transition-colors disabled:opacity-50"
          >
            {loading ? "Agendando..." : "Confirmar agendamento"}
          </button>
        )}
      </main>
    </div>
  );
}
