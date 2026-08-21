import { ApiError, mockDb } from "./mock-data";

const randomLatency = () => 250 + Math.random() * 400;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body ?? {}), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function getToken(init?: RequestInit): string | null {
  const headers = init?.headers as Record<string, string> | undefined;
  const auth = headers?.Authorization ?? headers?.authorization;
  if (!auth) return null;
  return auth.replace(/^Bearer\s+/i, "");
}

function parseBody(init?: RequestInit): any {
  if (!init?.body) return {};
  try {
    return JSON.parse(init.body as string);
  } catch {
    return {};
  }
}

interface Route {
  method: string;
  pattern: RegExp;
  handle: (match: RegExpMatchArray, body: any, query: URLSearchParams, token: string | null) => unknown;
}

const routes: Route[] = [
  { method: "POST", pattern: /^\/api\/auth\/login$/, handle: (_m, body) => mockDb.login(body.email, body.senha) },
  { method: "POST", pattern: /^\/api\/auth\/register$/, handle: (_m, body) => mockDb.register(body.nome, body.email, body.senha) },
  { method: "POST", pattern: /^\/api\/auth\/forgot-password$/, handle: (_m, body) => mockDb.forgotPassword(body.email) },
  { method: "POST", pattern: /^\/api\/auth\/reset-password$/, handle: (_m, body) => mockDb.resetPassword(body.token, body.novaSenha) },

  { method: "GET", pattern: /^\/api\/especialidades$/, handle: () => mockDb.getEspecialidades() },
  { method: "POST", pattern: /^\/api\/especialidades$/, handle: (_m, body) => mockDb.createEspecialidade(body.nome) },

  { method: "GET", pattern: /^\/api\/medicos$/, handle: (_m, _b, query) => {
      const espId = query.get("especialidadeId");
      return mockDb.getMedicos(espId ? Number(espId) : undefined);
  }},
  { method: "GET", pattern: /^\/api\/medicos\/(\d+)\/disponibilidade$/, handle: (m, _b, query) =>
      mockDb.getDisponibilidade(Number(m[1]), query.get("data") ?? "")
  },

  { method: "GET", pattern: /^\/api\/consultas$/, handle: (_m, _b, _q, token) =>
      mockDb.getConsultas(mockDb.userIdFromToken(token))
  },
  { method: "POST", pattern: /^\/api\/consultas$/, handle: (_m, body, _q, token) =>
      mockDb.agendarConsulta(mockDb.userIdFromToken(token), body.medicoId, body.dataHora, body.observacoes)
  },
  { method: "DELETE", pattern: /^\/api\/consultas\/(\d+)$/, handle: (m, _b, _q, token) =>
      mockDb.cancelarConsulta(mockDb.userIdFromToken(token), Number(m[1]))
  },
  { method: "PUT", pattern: /^\/api\/consultas\/(\d+)\/confirmar$/, handle: (m, _b, _q, token) =>
      mockDb.confirmarConsulta(mockDb.userIdFromToken(token), Number(m[1]))
  },
  { method: "PUT", pattern: /^\/api\/consultas\/(\d+)\/concluir$/, handle: (m, _b, _q, token) =>
      mockDb.concluirConsulta(mockDb.userIdFromToken(token), Number(m[1]))
  },
  { method: "POST", pattern: /^\/api\/consultas\/(\d+)\/prontuario$/, handle: (m, body, _q, token) =>
      mockDb.criarProntuario(mockDb.userIdFromToken(token), Number(m[1]), body)
  },
  { method: "GET", pattern: /^\/api\/consultas\/(\d+)\/prontuario$/, handle: (m) =>
      mockDb.getProntuario(Number(m[1]))
  },

  { method: "GET", pattern: /^\/api\/medico\/consultas$/, handle: (_m, _b, _q, token) =>
      mockDb.getConsultasMedico(mockDb.userIdFromToken(token))
  },

  { method: "GET", pattern: /^\/api\/admin\/dashboard$/, handle: (_m, _b, _q, token) =>
      mockDb.getDashboard(mockDb.userIdFromToken(token))
  },
  { method: "GET", pattern: /^\/api\/admin\/consultas$/, handle: () => mockDb.getAdminConsultas() },
  { method: "GET", pattern: /^\/api\/admin\/pacientes$/, handle: () => mockDb.getAdminPacientes() },
  { method: "POST", pattern: /^\/api\/admin\/medicos$/, handle: (_m, body) => mockDb.createMedico(body) },
  { method: "POST", pattern: /^\/api\/admin\/especialidades$/, handle: (_m, body) => mockDb.createEspecialidade(body.nome) },
  { method: "POST", pattern: /^\/api\/admin\/consultas$/, handle: (_m, body) =>
      mockDb.adminAgendarConsulta(body.pacienteId, body.medicoId, body.dataHora, body.observacoes ?? null)
  },
];

let installed = false;

export function installMockFetch() {
  if (installed || typeof window === "undefined") return;
  installed = true;

  const originalFetch = window.fetch.bind(window);

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;

    if (!url.startsWith("/api/")) return originalFetch(input, init);

    const [path, queryString] = url.split("?");
    const query = new URLSearchParams(queryString ?? "");
    const method = (init?.method ?? "GET").toUpperCase();

    const route = routes.find((r) => r.method === method && path.match(r.pattern));
    await new Promise((resolve) => setTimeout(resolve, randomLatency()));

    if (!route) {
      return jsonResponse({ error: `No mock route for ${method} ${path}` }, 404);
    }

    try {
      const match = path.match(route.pattern)!;
      const body = route.handle(match, parseBody(init), query, getToken(init));
      return jsonResponse(body, 200);
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 400;
      const message = err instanceof Error ? err.message : "Erro inesperado.";
      return jsonResponse({ error: message }, status);
    }
  };
}
