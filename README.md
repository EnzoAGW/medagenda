# MedAgenda

Plataforma de agendamento médico com autenticação multi-role, detecção de conflitos e disponibilidade em tempo real.

---

## O problema

Clínicas pequenas gerenciam agendamentos por telefone ou planilha — sem controle de conflito, sem visibilidade por papel, sem histórico estruturado. MedAgenda resolve isso com uma API REST que centraliza pacientes, médicos e consultas em um único fluxo autenticado.

---

## Arquitetura

```
medagenda/
├── back/                     # ASP.NET Core 10 — Minimal API
│   ├── Program.cs            # Todos os endpoints em arquivo único (flat)
│   ├── Models/               # Entidades EF Core
│   ├── DTOs/                 # Records de entrada
│   ├── Data/
│   │   └── AppDbContext.cs   # DbContext + seed automático
│   └── Migrations/           # EF Core migrations
│
└── front/                    # Next.js 16 (App Router)
    ├── app/
    │   ├── login/            # Login + cadastro de paciente
    │   ├── consultas/        # Dashboard do paciente
    │   ├── agendamento/      # Fluxo de 3 etapas
    │   └── medico/           # Dashboard do médico
    ├── store/auth.ts         # Zustand + persist (localStorage)
    └── lib/api.ts            # Cliente HTTP tipado
```

---

## Tech Stack

| Camada | Tecnologia |
|---|---|
| Backend | ASP.NET Core 10 · Minimal API |
| ORM | Entity Framework Core 10 |
| Banco | SQL Server (LocalDB em dev) |
| Auth | JWT Bearer · BCrypt.Net-Next |
| Frontend | Next.js 16 · TypeScript · Tailwind CSS 4 |
| Estado | Zustand (persist middleware) |

---

## Funcionalidades

### Autenticação
- Registro e login de **pacientes** (email + senha)
- Login de **médicos** e **admin** via seed ou cadastro pelo painel
- JWT com roles `paciente`, `medico`, `admin` — claim `role` sem mapping inbound
- Expiração de 7 dias; token persiste no localStorage via Zustand

### Paciente
- Visualizar consultas com status (`Agendada`, `Confirmada`, `Concluida`, `Cancelada`)
- Agendar em 3 etapas: escolha de especialidade → médico + data → horário
- Cancelar consultas (somente se status `Agendada`)

### Médico
- Visualizar todas as consultas atribuídas
- Confirmar e concluir consultas
- Disponibilidade gerada automaticamente: 08h–18h em slots de 30 min

### Admin
- Cadastrar médicos e especialidades
- Visão geral de todas as consultas

### Regras de negócio
- **Detecção de conflito**: bloqueia agendamento se o médico já tem consulta no mesmo horário
- **Validação de data**: não aceita agendamentos no passado
- **Status machine**: cancelamento só de `Agendada`; conclusão de `Confirmada`

---

## Rodando localmente

### Pré-requisitos

- .NET 10 SDK
- Node.js 20+
- SQL Server LocalDB (vem com o Visual Studio)
- `dotnet-ef` instalado globalmente

```bash
dotnet tool install --global dotnet-ef
```

### Backend

```bash
cd medagenda/back
dotnet run
```

A aplicação sobe em `http://localhost:5142`.  
Na primeira execução, o EF Core executa as migrations e faz o seed automático:

| Role | Email | Senha |
|---|---|---|
| Admin | admin@medagenda.dev | admin123 |
| Médico | carlos@medagenda.dev | med123 |
| Médico | ana@medagenda.dev | med123 |
| Médico | joao@medagenda.dev | med123 |

Swagger disponível em `http://localhost:5142/swagger`.

### Frontend

```bash
cd medagenda/front
npm install
npm run dev
```

Acesse `http://localhost:3000`. As chamadas `/api/*` são reescritas automaticamente para `http://localhost:5142/*` via `next.config.ts`.

---

## API Reference

### Auth

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| `POST` | `/auth/register` | Público | Cria conta de paciente |
| `POST` | `/auth/login` | Público | Retorna JWT + role |

### Especialidades e Médicos

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| `GET` | `/especialidades` | Público | Lista especialidades |
| `GET` | `/medicos?especialidadeId=1` | Público | Lista médicos (filtro opcional) |
| `GET` | `/medicos/{id}/disponibilidade?data=2025-07-10` | Público | Slots livres do dia |

### Consultas — Paciente

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| `GET` | `/consultas` | `paciente` | Consultas do paciente logado |
| `POST` | `/consultas` | `paciente` | Agendar consulta |
| `DELETE` | `/consultas/{id}` | `paciente` | Cancelar consulta |

### Consultas — Médico

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| `GET` | `/medico/consultas` | `medico` | Consultas atribuídas ao médico logado |
| `PUT` | `/consultas/{id}/confirmar` | `medico`, `admin` | Confirmar consulta |
| `PUT` | `/consultas/{id}/concluir` | `medico`, `admin` | Concluir consulta |

### Admin

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| `GET` | `/admin/consultas` | `admin` | Todas as consultas |
| `POST` | `/admin/medicos` | `admin` | Cadastrar médico |
| `POST` | `/admin/especialidades` | `admin` | Cadastrar especialidade |

---

## Modelo de dados

```
Especialidade          Medico                Paciente
─────────────          ──────                ────────
Id                     Id                    Id
Nome                   Nome                  Nome
                       CRM (unique)          Email (unique)
                       Email                 SenhaHash
                       SenhaHash
                       EspecialidadeId ──────────────────────────┐
                                                                  │
Consulta                                                          │
────────                                                          │
Id                                                                │
PacienteId ──► Paciente                                           │
MedicoId   ──► Medico ◄────────────────────────────────────────── ┘
DataHora
Status     (Agendada | Confirmada | Cancelada | Concluida)
Observacoes
CriadoEm
```

---

## Decisões técnicas

| Decisão | Motivo |
|---|---|
| Minimal API flat (tudo em `Program.cs`) | Elimina camadas de abstração desnecessárias para um domínio simples; toda a lógica fica rastreável em um único arquivo |
| `MapInboundClaims = false` | Evita que o middleware renomeie `role` → `http://schemas.microsoft.com/ws/2008/06/identity/claims/role`, quebrando a autorização |
| Slot gerado no servidor | Garante consistência com o fuso horário e evita race conditions no cliente |
| Zustand `persist` | Sessão sobrevive a refresh sem back-and-forth com o servidor |
| Proxy `next.config.ts` | Elimina CORS em dev sem configuração adicional no backend |
