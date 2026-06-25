"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/store/auth";
import {
  getConsultasMedico,
  confirmarConsulta,
  concluirConsulta,
  type ConsultaMedico,
} from "@/lib/api";

const STATUS_COLORS: Record<string, string> = {
  Agendada: "bg-yellow-100 text-yellow-800",
  Confirmada: "bg-green-100 text-green-800",
  Cancelada: "bg-red-100 text-red-700",
  Concluida: "bg-slate-100 text-slate-600",
};

export default function MedicoDashboard() {
  const { token, nome, clear } = useAuth();
  const router = useRouter();
  const [consultas, setConsultas] = useState<ConsultaMedico[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) { router.replace("/login"); return; }
    getConsultasMedico(token)
      .then(setConsultas)
      .finally(() => setLoading(false));
  }, [token, router]);

  async function handleAction(id: number, action: "confirmar" | "concluir") {
    if (!token) return;
    try {
      if (action === "confirmar") await confirmarConsulta(token, id);
      else await concluirConsulta(token, id);
      setConsultas((prev) =>
        prev.map((c) =>
          c.id === id
            ? { ...c, status: action === "confirmar" ? "Confirmada" : "Concluida" }
            : c
        )
      );
    } catch (err) {
      alert(err instanceof Error ? err.message : "Erro.");
    }
  }

  const pendentes = consultas.filter((c) => c.status === "Agendada" || c.status === "Confirmada");
  const historico = consultas.filter((c) => c.status === "Concluida" || c.status === "Cancelada");

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xl">🏥</span>
          <span className="font-bold text-slate-800">MedAgenda</span>
          <span className="text-xs text-slate-400 ml-1">· Painel do médico</span>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-slate-500">{nome}</span>
          <button
            onClick={() => { clear(); router.replace("/login"); }}
            className="text-sm text-slate-400 hover:text-slate-700"
          >
            Sair
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-lg font-bold text-slate-800">Consultas</h1>
          <span className="text-sm text-slate-500">{pendentes.length} pendente(s)</span>
        </div>

        {loading && <p className="text-sm text-slate-500">Carregando...</p>}

        {pendentes.length > 0 && (
          <section className="mb-8">
            <p className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-3">Pendentes</p>
            <div className="space-y-3">
              {pendentes.map((c) => (
                <div key={c.id} className="bg-white rounded-xl border border-slate-200 px-5 py-4 flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-800">{c.paciente}</p>
                    <p className="text-sm text-slate-500">
                      {new Date(c.dataHora).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
                    </p>
                    {c.observacoes && (
                      <p className="text-xs text-slate-400 mt-1 italic">"{c.observacoes}"</p>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${STATUS_COLORS[c.status]}`}>
                      {c.status}
                    </span>
                    <div className="flex gap-2">
                      {c.status === "Agendada" && (
                        <button
                          onClick={() => handleAction(c.id, "confirmar")}
                          className="text-xs text-green-600 hover:text-green-800 font-medium hover:underline"
                        >
                          Confirmar
                        </button>
                      )}
                      {c.status === "Confirmada" && (
                        <button
                          onClick={() => handleAction(c.id, "concluir")}
                          className="text-xs text-blue-600 hover:text-blue-800 font-medium hover:underline"
                        >
                          Concluir
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {historico.length > 0 && (
          <section>
            <p className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-3">Histórico</p>
            <div className="space-y-2">
              {historico.map((c) => (
                <div key={c.id} className="bg-white rounded-xl border border-slate-200 px-5 py-3 flex items-center justify-between gap-3 opacity-60">
                  <div>
                    <p className="text-sm font-medium text-slate-700">{c.paciente}</p>
                    <p className="text-xs text-slate-400">
                      {new Date(c.dataHora).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
                    </p>
                  </div>
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${STATUS_COLORS[c.status]}`}>
                    {c.status}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
