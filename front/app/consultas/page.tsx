"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/store/auth";
import { getConsultas, cancelarConsulta, type Consulta } from "@/lib/api";

type StatusKey = "Agendada" | "Confirmada" | "Cancelada" | "Concluida";

const STATUS_CONFIG: Record<StatusKey, { label: string; icon: string; classes: string }> = {
  Agendada: {
    label: "Agendada",
    icon: "M12 6v6l4 2m-4-8a8 8 0 100 16 8 8 0 000-16z",
    classes: "bg-warn-light text-warn",
  },
  Confirmada: {
    label: "Confirmada",
    icon: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z",
    classes: "bg-ok-light text-ok",
  },
  Cancelada: {
    label: "Cancelada",
    icon: "M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z",
    classes: "bg-crit-light text-crit",
  },
  Concluida: {
    label: "Concluída",
    icon: "M5 13l4 4L19 7",
    classes: "bg-surface-alt text-ink-muted",
  },
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status as StatusKey] ?? {
    label: status, icon: "", classes: "bg-surface-alt text-ink-muted",
  };
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full ${cfg.classes}`}>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5">
        <path d={cfg.icon} />
      </svg>
      {cfg.label}
    </span>
  );
}

export default function ConsultasPage() {
  const { token, nome, clear } = useAuth();
  const router = useRouter();
  const [consultas, setConsultas] = useState<Consulta[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) { router.replace("/login"); return; }
    getConsultas(token)
      .then(setConsultas)
      .catch(() => setError("Não foi possível carregar as consultas."))
      .finally(() => setLoading(false));
  }, [token, router]);

  async function handleCancel(id: number) {
    if (!token || !confirm("Cancelar esta consulta? Esta ação não pode ser desfeita.")) return;
    try {
      await cancelarConsulta(token, id);
      setConsultas((prev) =>
        prev.map((c) => (c.id === id ? { ...c, status: "Cancelada" } : c))
      );
    } catch (err) {
      alert(err instanceof Error ? err.message : "Erro ao cancelar.");
    }
  }

  const stats = {
    total: consultas.length,
    agendadas: consultas.filter((c) => c.status === "Agendada").length,
    confirmadas: consultas.filter((c) => c.status === "Confirmada").length,
  };

  return (
    <div className="min-h-screen bg-surface">
      {/* Header */}
      <header className="bg-white border-b border-border sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-brand-light flex items-center justify-center" aria-hidden="true">
              <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4 text-brand">
                <path d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z" />
                <path fillRule="evenodd" d="M4 5a2 2 0 012-2 3 3 0 003 3h2a3 3 0 003-3 2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V5zm3 4a1 1 0 000 2h.01a1 1 0 100-2H7zm3 0a1 1 0 000 2h3a1 1 0 100-2h-3zm-3 4a1 1 0 100 2h.01a1 1 0 100-2H7zm3 0a1 1 0 100 2h3a1 1 0 000-2h-3z" clipRule="evenodd" />
              </svg>
            </div>
            <span className="font-bold text-ink">MedAgenda</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden sm:block text-sm text-ink-muted">Olá, <strong className="text-ink">{nome}</strong></span>
            <Link
              href="/agendamento"
              className="inline-flex items-center gap-2 min-h-[40px] px-4 bg-brand hover:bg-brand-dark text-white text-sm font-semibold rounded-xl transition-colors"
            >
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
              </svg>
              Nova consulta
            </Link>
            <button
              onClick={() => { clear(); router.replace("/login"); }}
              className="text-sm text-ink-muted hover:text-ink transition-colors"
              aria-label="Sair da conta"
            >
              Sair
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
        <h1 className="text-xl font-bold text-ink mb-6">Minhas consultas</h1>

        {/* Stats */}
        {!loading && consultas.length > 0 && (
          <div className="grid grid-cols-3 gap-3 mb-8">
            <StatCard label="Total" value={stats.total} color="text-ink" />
            <StatCard label="Agendadas" value={stats.agendadas} color="text-warn" />
            <StatCard label="Confirmadas" value={stats.confirmadas} color="text-ok" />
          </div>
        )}

        {/* Estado de erro */}
        {error && (
          <div role="alert" className="mb-6 flex items-center gap-3 bg-crit-light border border-crit/20 text-crit text-sm rounded-xl px-4 py-3">
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5 shrink-0">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414z" clipRule="evenodd" />
            </svg>
            {error}
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white rounded-2xl border border-border h-24 animate-pulse" />
            ))}
          </div>
        )}

        {/* Empty state */}
        {!loading && !error && consultas.length === 0 && (
          <div className="text-center py-20">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-brand-light mb-4">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="w-8 h-8 text-brand">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 9v7.5" />
              </svg>
            </div>
            <p className="text-lg font-semibold text-ink mb-1">Nenhuma consulta agendada</p>
            <p className="text-sm text-ink-muted mb-6">Agende sua primeira consulta em poucos passos.</p>
            <Link
              href="/agendamento"
              className="inline-flex items-center gap-2 min-h-[44px] px-6 bg-brand hover:bg-brand-dark text-white text-sm font-semibold rounded-xl transition-colors"
            >
              Agendar agora
            </Link>
          </div>
        )}

        {/* Lista */}
        <ul className="space-y-3" aria-label="Lista de consultas">
          {consultas.map((c) => (
            <li key={c.id} className="bg-white rounded-2xl border border-border shadow-sm overflow-hidden">
              <div className="flex items-start gap-4 p-5">
                {/* Ícone de especialidade */}
                <div className="shrink-0 w-10 h-10 rounded-xl bg-brand-light flex items-center justify-center mt-0.5" aria-hidden="true">
                  <svg viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5 text-brand">
                    <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
                  </svg>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-ink leading-tight">{c.medico}</p>
                      <p className="text-sm text-ink-muted mt-0.5">{c.especialidade}</p>
                    </div>
                    <StatusBadge status={c.status} />
                  </div>

                  <div className="mt-3 flex items-center gap-4 text-sm text-ink-muted">
                    <span className="flex items-center gap-1.5">
                      <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4 text-ink-subtle">
                        <path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd" />
                      </svg>
                      {new Date(c.dataHora).toLocaleDateString("pt-BR", { dateStyle: "long" })}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4 text-ink-subtle">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                      </svg>
                      {new Date(c.dataHora).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </div>

                  {c.observacoes && (
                    <p className="mt-2 text-sm text-ink-muted italic bg-surface rounded-lg px-3 py-2">
                      "{c.observacoes}"
                    </p>
                  )}

                  {c.status === "Agendada" && (
                    <div className="mt-3">
                      <button
                        onClick={() => handleCancel(c.id)}
                        className="text-sm text-crit font-medium hover:underline"
                      >
                        Cancelar consulta
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}

function StatCard({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="bg-white rounded-2xl border border-border p-4 text-center">
      <p className={`text-2xl font-bold ${color}`}>{value}</p>
      <p className="text-xs text-ink-muted mt-0.5">{label}</p>
    </div>
  );
}
