"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/store/auth";
import { getConsultas, cancelarConsulta, type Consulta } from "@/lib/api";

const STATUS_COLORS: Record<string, string> = {
  Agendada: "bg-yellow-100 text-yellow-800",
  Confirmada: "bg-green-100 text-green-800",
  Cancelada: "bg-red-100 text-red-700 line-through",
  Concluida: "bg-slate-100 text-slate-600",
};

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
      .catch(() => setError("Erro ao carregar consultas."))
      .finally(() => setLoading(false));
  }, [token, router]);

  async function handleCancel(id: number) {
    if (!token || !confirm("Cancelar esta consulta?")) return;
    try {
      await cancelarConsulta(token, id);
      setConsultas((prev) =>
        prev.map((c) => (c.id === id ? { ...c, status: "Cancelada" } : c))
      );
    } catch (err) {
      alert(err instanceof Error ? err.message : "Erro ao cancelar.");
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xl">🏥</span>
          <span className="font-bold text-slate-800">MedAgenda</span>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-slate-500">Olá, {nome}</span>
          <Link
            href="/agendamento"
            className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
          >
            + Nova consulta
          </Link>
          <button onClick={() => { clear(); router.replace("/login"); }} className="text-sm text-slate-400 hover:text-slate-700">
            Sair
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8">
        <h1 className="text-lg font-bold text-slate-800 mb-6">Minhas consultas</h1>

        {loading && <p className="text-sm text-slate-500">Carregando...</p>}
        {error && <p className="text-sm text-red-600">{error}</p>}

        {!loading && consultas.length === 0 && (
          <div className="text-center py-16 text-slate-400">
            <p className="text-4xl mb-3">📅</p>
            <p className="font-medium">Nenhuma consulta agendada.</p>
            <Link href="/agendamento" className="mt-3 inline-block text-blue-600 text-sm hover:underline">
              Agendar agora
            </Link>
          </div>
        )}

        <div className="space-y-3">
          {consultas.map((c) => (
            <div key={c.id} className="bg-white rounded-xl border border-slate-200 px-5 py-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-slate-800">{c.medico}</p>
                  <p className="text-sm text-slate-500">{c.especialidade}</p>
                  <p className="text-sm text-slate-500 mt-1">
                    {new Date(c.dataHora).toLocaleString("pt-BR", {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                  </p>
                  {c.observacoes && (
                    <p className="text-xs text-slate-400 mt-1 italic">"{c.observacoes}"</p>
                  )}
                </div>
                <div className="flex flex-col items-end gap-2 shrink-0">
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${STATUS_COLORS[c.status] ?? ""}`}>
                    {c.status}
                  </span>
                  {c.status === "Agendada" && (
                    <button
                      onClick={() => handleCancel(c.id)}
                      className="text-xs text-red-500 hover:text-red-700 hover:underline"
                    >
                      Cancelar
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
