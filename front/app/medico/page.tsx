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

export default function MedicoDashboard() {
  const { token, nome, clear } = useAuth();
  const router = useRouter();
  const [consultas, setConsultas] = useState<ConsultaMedico[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) { router.replace("/login"); return; }
    getConsultasMedico(token)
      .then(setConsultas)
      .catch(() => setError("Não foi possível carregar as consultas."))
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
      alert(err instanceof Error ? err.message : "Erro ao atualizar.");
    }
  }

  const pendentes   = consultas.filter((c) => c.status === "Agendada" || c.status === "Confirmada");
  const historico   = consultas.filter((c) => c.status === "Concluida" || c.status === "Cancelada");
  const hoje = new Date().toDateString();
  const hojePendentes = pendentes.filter((c) => new Date(c.dataHora).toDateString() === hoje);

  return (
    <div className="min-h-screen bg-surface">
      {/* Header */}
      <header className="bg-white border-b border-border sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-brand-light flex items-center justify-center" aria-hidden="true">
              <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4 text-brand">
                <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
              </svg>
            </div>
            <div>
              <p className="font-bold text-ink leading-tight">MedAgenda</p>
              <p className="text-xs text-ink-muted leading-tight">Painel do médico</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden sm:block text-sm text-ink-muted">Dr(a). <strong className="text-ink">{nome}</strong></span>
            <button
              onClick={() => { clear(); router.replace("/login"); }}
              className="text-sm text-ink-muted hover:text-ink"
              aria-label="Sair da conta"
            >
              Sair
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
        <h1 className="text-xl font-bold text-ink mb-6">Consultas</h1>

        {/* Resumo do dia */}
        {!loading && (
          <div className="grid grid-cols-3 gap-3 mb-8">
            <div className="bg-white rounded-2xl border border-border p-4 text-center">
              <p className="text-2xl font-bold text-ink">{pendentes.length}</p>
              <p className="text-xs text-ink-muted mt-0.5">Pendentes</p>
            </div>
            <div className="bg-white rounded-2xl border border-border p-4 text-center">
              <p className="text-2xl font-bold text-warn">{hojePendentes.length}</p>
              <p className="text-xs text-ink-muted mt-0.5">Hoje</p>
            </div>
            <div className="bg-white rounded-2xl border border-border p-4 text-center">
              <p className="text-2xl font-bold text-ok">{consultas.filter(c => c.status === "Concluida").length}</p>
              <p className="text-xs text-ink-muted mt-0.5">Concluídas</p>
            </div>
          </div>
        )}

        {error && (
          <div role="alert" className="mb-6 flex items-center gap-3 bg-crit-light border border-crit/20 text-crit text-sm rounded-xl px-4 py-3">
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5 shrink-0">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414z" clipRule="evenodd" />
            </svg>
            {error}
          </div>
        )}

        {loading && (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white rounded-2xl border border-border h-24 animate-pulse" />
            ))}
          </div>
        )}

        {/* Pendentes */}
        {!loading && pendentes.length > 0 && (
          <section aria-labelledby="pendentes-heading" className="mb-8">
            <h2 id="pendentes-heading" className="text-xs font-bold uppercase tracking-widest text-ink-muted mb-3">
              Pendentes
            </h2>
            <ul className="space-y-3">
              {pendentes.map((c) => (
                <li key={c.id} className="bg-white rounded-2xl border border-border shadow-sm p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="font-semibold text-ink">{c.paciente}</p>
                        <StatusBadge status={c.status} />
                      </div>
                      <div className="flex items-center gap-4 text-sm text-ink-muted">
                        <span className="flex items-center gap-1.5">
                          <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4 text-ink-subtle">
                            <path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd" />
                          </svg>
                          {new Date(c.dataHora).toLocaleDateString("pt-BR", { dateStyle: "short" })}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4 text-ink-subtle">
                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                          </svg>
                          {new Date(c.dataHora).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </div>
                      {c.observacoes && (
                        <p className="mt-2 text-sm text-ink-muted italic">&ldquo;{c.observacoes}&rdquo;</p>
                      )}
                    </div>

                    <div className="flex flex-col gap-2 shrink-0">
                      {c.status === "Agendada" && (
                        <button
                          onClick={() => handleAction(c.id, "confirmar")}
                          className="min-h-[36px] px-4 text-xs font-semibold text-ok border border-ok/30 bg-ok-light hover:bg-ok hover:text-white rounded-xl transition-colors"
                        >
                          Confirmar
                        </button>
                      )}
                      {c.status === "Confirmada" && (
                        <button
                          onClick={() => handleAction(c.id, "concluir")}
                          className="min-h-[36px] px-4 text-xs font-semibold text-brand border border-brand/30 bg-brand-light hover:bg-brand hover:text-white rounded-xl transition-colors"
                        >
                          Concluir
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Histórico */}
        {!loading && historico.length > 0 && (
          <section aria-labelledby="historico-heading">
            <h2 id="historico-heading" className="text-xs font-bold uppercase tracking-widest text-ink-muted mb-3">
              Histórico
            </h2>
            <ul className="space-y-2">
              {historico.map((c) => (
                <li key={c.id} className="bg-white rounded-2xl border border-border px-5 py-3 flex items-center justify-between gap-3 opacity-60">
                  <div>
                    <p className="text-sm font-medium text-ink">{c.paciente}</p>
                    <p className="text-xs text-ink-muted">
                      {new Date(c.dataHora).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
                    </p>
                  </div>
                  <StatusBadge status={c.status} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {!loading && consultas.length === 0 && !error && (
          <div className="text-center py-20 text-ink-muted">
            <p className="text-4xl mb-3">📋</p>
            <p className="font-medium text-ink">Nenhuma consulta atribuída.</p>
          </div>
        )}
      </main>
    </div>
  );
}
