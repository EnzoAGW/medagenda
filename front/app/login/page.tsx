"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { login, register } from "@/lib/api";
import { useAuth } from "@/store/auth";

export default function LoginPage() {
  const router = useRouter();
  const setAuth = useAuth((s) => s.setAuth);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "register") {
        await register(nome, email, senha);
        setMode("login");
        setNome("");
        setError("");
        return;
      }
      const data = await login(email, senha);
      setAuth(data);
      if (data.role === "medico") router.replace("/medico");
      else if (data.role === "admin") router.replace("/admin");
      else router.replace("/consultas");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Credenciais inválidas.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface px-4 py-12">
      <div className="w-full max-w-sm">

        {/* Logo / Brand */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-brand-light mb-4">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="w-7 h-7 text-brand stroke-current" strokeWidth="1.8">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-ink tracking-tight">MedAgenda</h1>
          <p className="text-sm text-ink-muted mt-1">
            {mode === "login" ? "Entre na sua conta" : "Crie sua conta de paciente"}
          </p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl border border-border shadow-sm p-8">
          {error && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 text-sm text-crit bg-crit-light border border-crit/20 rounded-xl px-4 py-3"
            >
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4 mt-0.5 shrink-0">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L10 11.06l1.72 1.72a.75.75 0 101.06-1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z" clipRule="evenodd" />
              </svg>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            {mode === "register" && (
              <div>
                <label htmlFor="nome" className="block text-sm font-medium text-ink mb-1.5">
                  Nome completo
                </label>
                <input
                  id="nome"
                  type="text"
                  required
                  autoComplete="name"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  className="w-full border border-border rounded-xl px-4 py-3 text-sm text-ink placeholder-ink-subtle focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-colors"
                  placeholder="Seu nome completo"
                />
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-ink mb-1.5">
                E-mail
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full border border-border rounded-xl px-4 py-3 text-sm text-ink placeholder-ink-subtle focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-colors"
                placeholder="seu@email.com"
              />
            </div>

            <div>
              <label htmlFor="senha" className="block text-sm font-medium text-ink mb-1.5">
                Senha
              </label>
              <input
                id="senha"
                type="password"
                required
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                className="w-full border border-border rounded-xl px-4 py-3 text-sm text-ink placeholder-ink-subtle focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-colors"
                placeholder="••••••••"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[44px] bg-brand hover:bg-brand-dark text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              aria-busy={loading}
            >
              {loading
                ? "Aguarde..."
                : mode === "login"
                ? "Entrar"
                : "Criar conta"}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-ink-muted">
            {mode === "login" ? "Não tem conta?" : "Já tem conta?"}{" "}
            <button
              type="button"
              onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }}
              className="text-brand font-semibold hover:underline"
            >
              {mode === "login" ? "Criar conta" : "Entrar"}
            </button>
          </p>
        </div>

        {/* Credenciais de demo */}
        <div className="mt-5 rounded-xl border border-border bg-white px-4 py-3 space-y-1.5">
          <p className="text-xs font-semibold text-ink-muted uppercase tracking-wider mb-2">Credenciais de demo</p>
          <Cred role="Admin" email="admin@medagenda.dev" senha="admin123" />
          <Cred role="Médico" email="carlos@medagenda.dev" senha="med123" />
          <Cred role="Paciente" email="maria@email.com" senha="pac123" />
        </div>
      </div>
    </div>
  );
}

function Cred({ role, email, senha }: { role: string; email: string; senha: string }) {
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="font-medium text-ink">{role}</span>
      <span className="text-ink-muted font-mono">{email} / {senha}</span>
    </div>
  );
}
