# MedAgenda

Plataforma de agendamento médico com autenticação multi-role, prontuário eletrônico, dashboard analítico e recuperação de senha — construída como produto whitelabel de clínica.

---

## O problema

Clínicas pequenas gerenciam agendamentos por telefone ou planilha — sem controle de conflito, sem visibilidade por papel, sem histórico clínico estruturado. MedAgenda centraliza pacientes, médicos e consultas em um único fluxo autenticado, adicionando prontuário pós-consulta e inteligência analítica ao painel administrativo.

---

## Arquitetura

```
medagenda/
├── back/                     # ASP.NET Core 10 — Minimal API
│   ├── Program.cs            # Todos os endpoints (flat, sem controllers)
│   ├── Models/               # Entidades EF Core
│   ├── DTOs/                 # Records de entrada/saída
│   ├── Data/
│   │   └── AppDbContext.cs   # DbContext + seed automático
│   └── Migrations/           # EF Core migrations
│
├── front/                    # Next.js 16 (App Router)
│   ├── app/
│   │   ├── login/            # Login · Registro · Recuperação de senha
│   │   ├── consultas/        # Dashboard do paciente + prontuário
│   │   ├── agendamento/      # Wizard de 4 etapas
│   │   ├── medico/           # Dashboard do médico + prontuário
│   │   └── admin/            # Painel admin com dashboard analítico
│   ├── store/auth.ts         # Zustand + persist (localStorage)
│   └── lib/api.ts            # Cliente HTTP tipado
│
└── .github/workflows/
    └── ci.yml                # CI paralelo: .NET 10 + Node 20
```

---

## Tech Stack

| Camada | Tecnologia |
|---|---|
| Backend | ASP.NET Core 10 · Minimal API |
| ORM | Entity Framework Core 10 |
| Banco | SQL Server (LocalDB em dev) |
| Auth | JWT Bearer · BCrypt.Net-Next |
| Frontend | Next.js 16 · TypeScript |
| UI | Chakra UI v2 · Tailwind CSS 4 |
| Estado | Zustand (persist middleware) |
| CI/CD | GitHub Actions |

---

## Funcionalidades

### Autenticação
- Registro e login de **pacientes** (email + senha)
- Login de **médicos** e **admin** via seed ou cadastro pelo painel
- JWT com roles `paciente`, `medico`, `admin` — expiração de 7 dias
- **Recuperação de senha** em 2 etapas: geração de token (TTL 15 min) + redefinição *(fluxo ilustrativo — em produção o token seria enviado por e-mail)*

### Paciente
- Visualizar consultas com status em tempo real
- Agendar em wizard de 4 etapas: especialidade → médico + data → horário → confirmação
- Cancelar consultas (somente `Agendada`)
- **Visualizar prontuário** das consultas concluídas (diagnóstico, CID-10, prescrição, retorno)

### Médico
- Dashboard de consultas pendentes e histórico
- Confirmar consultas (`Agendada → Confirmada`)
- **Registrar prontuário** e concluir consulta em operação atômica:
  - Diagnóstico (obrigatório)
  - CID-10, Prescrição, Observações clínicas, Retorno recomendado
- Disponibilidade gerada com base na **duração configurável** por médico (15 / 20 / 30 / 45 / 60 min)

### Admin
- **Dashboard analítico** com:
  - KPIs: total de consultas, concluídas, pendentes, canceladas e taxa de conclusão
  - Gráfico de volume diário (últimos 7 dias)
  - Donut chart de distribuição por status com % de conclusão
  - Ranking de consultas por especialidade (top 6)
  - Top 5 médicos por consultas concluídas
- Cadastrar médicos com duração de consulta (padrão 30 min)
- Cadastrar especialidades
- Agendar consultas em nome de pacientes
- Visão consolidada de todas as consultas

### Regras de negócio
- **Detecção de conflito**: bloqueia agendamento se o médico já tem consulta no horário
- **Validação de data**: rejeita agendamentos no passado
- **State machine de status**: `Agendada → Confirmada → Concluida` / `Agendada → Cancelada`
- **Prontuário 1:1 com consulta**: unique index em `ConsultaId`, cascade delete, upsert idempotente
- **Duração real por médico**: `GerarSlots()` usa `DuracaoConsultaMinutos` do banco, não hardcode

---

## Rodando localmente

### Pré-requisitos

- .NET 10 SDK
- Node.js 20+
- SQL Server LocalDB (incluso no Visual Studio)
- `dotnet-ef` instalado globalmente

```bash
dotnet tool install --global dotnet-ef
```

### Backend

```bash
cd medagenda/back
dotnet run
```

Sobe em `http://localhost:5142`. Na primeira execução o EF Core aplica todas as migrations e executa o seed:

| Role | Email | Senha |
|---|---|---|
| Admin | admin@medagenda.dev | admin123 |
| Médico | carlos@medagenda.dev | med123 |
| Médico | ana@medagenda.dev | med123 |
| Médico | joao@medagenda.dev | med123 |
| Paciente | maria@email.com | pac123 |

Swagger disponível em `http://localhost:5142/swagger`.

### Frontend

```bash
cd medagenda/front
npm install
npm run dev
```

Acesse `http://localhost:3000`. As chamadas `/api/*` são reescritas para `http://localhost:5142/*` via `next.config.ts`.

---

## API Reference

### Auth

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| `POST` | `/auth/register` | Público | Cria conta de paciente |
| `POST` | `/auth/login` | Público | Retorna JWT + role |
| `POST` | `/auth/forgot-password` | Público | Gera token de recuperação (TTL 15 min) |
| `POST` | `/auth/reset-password` | Público | Valida token e redefine senha |

### Especialidades e Médicos

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| `GET` | `/especialidades` | Público | Lista especialidades |
| `GET` | `/medicos?especialidadeId=1` | Público | Lista médicos com duração de consulta |
| `GET` | `/medicos/{id}/disponibilidade?data=2025-07-10` | Público | Slots livres baseados na duração do médico |

### Consultas — Paciente

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| `GET` | `/consultas` | `paciente` | Consultas do paciente logado |
| `POST` | `/consultas` | `paciente` | Agendar consulta |
| `DELETE` | `/consultas/{id}` | `paciente` | Cancelar consulta |
| `GET` | `/consultas/{id}/prontuario` | `paciente` | Visualizar prontuário da consulta |

### Consultas — Médico

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| `GET` | `/medico/consultas` | `medico` | Consultas atribuídas ao médico logado |
| `PUT` | `/consultas/{id}/confirmar` | `medico`, `admin` | Confirmar consulta |
| `POST` | `/consultas/{id}/prontuario` | `medico`, `admin` | Registrar prontuário e concluir consulta |
| `GET` | `/consultas/{id}/prontuario` | `medico`, `admin` | Visualizar prontuário |

### Admin

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| `GET` | `/admin/dashboard` | `admin` | KPIs, gráficos e rankings |
| `GET` | `/admin/consultas` | `admin` | Todas as consultas |
| `POST` | `/admin/consultas` | `admin` | Agendar em nome de paciente |
| `GET` | `/admin/pacientes` | `admin` | Lista todos os pacientes |
| `POST` | `/admin/medicos` | `admin` | Cadastrar médico com duração de consulta |
| `POST` | `/admin/especialidades` | `admin` | Cadastrar especialidade |

---

## Modelo de dados

```
Especialidade       Medico                    Paciente
─────────────       ──────                    ────────
Id                  Id                        Id
Nome                Nome                      Nome
                    CRM (unique)              Email (unique)
                    Email                     SenhaHash
                    SenhaHash
                    DuracaoConsultaMinutos
                    EspecialidadeId ──► Especialidade

Consulta                              Prontuario
────────                              ──────────
Id                                    Id
PacienteId ──► Paciente               ConsultaId (unique) ──► Consulta
MedicoId   ──► Medico                 Diagnostico (obrigatório)
DataHora                              CID
Status                                Prescricao
Observacoes                           Observacoes
CriadoEm                              RetornoRecomendado
Prontuario ◄── (1:1, cascade)         CriadoEm · AtualizadoEm
```

---

## CI/CD

GitHub Actions com dois jobs paralelos acionados em push/PR para `main` quando há mudanças em `medagenda/**`:

```yaml
backend:  .NET 10 · restore → build Release
frontend: Node 20 · npm ci → next build
```

---

## Decisões técnicas

| Decisão | Motivo |
|---|---|
| Minimal API flat em `Program.cs` | Elimina abstrações desnecessárias; toda a lógica rastreável em um arquivo |
| `MapInboundClaims = false` | Evita que o middleware renomeie `role` para a URI longa do WS-Federation |
| Prontuário 1:1 com unique index | Garante integridade sem validação em código; upsert idempotente via EF |
| Slot gerado no servidor | Consistência de fuso e prevenção de race condition no cliente |
| `resetCSS={false}` no ChakraProvider | Evita hydration mismatch no Next.js 16 causado pelo GlobalStyle injetado inline no SSR |
| Recuperação de senha in-memory | Escopo de portfólio: sem dependência de serviço de e-mail; token retornado no body com aviso de demo |
| Zustand `persist` | Sessão sobrevive a refresh sem round-trip ao servidor |
