# MedAgenda

A full-stack medical scheduling platform with multi-role authentication, electronic medical records, an analytics dashboard, and password recovery — built as a whitelabel clinic product.

---

## The problem

Small clinics manage appointments over the phone or in spreadsheets — no conflict detection, no role-based visibility, no structured clinical history. MedAgenda centralizes patients, doctors, and appointments in a single authenticated flow, adding post-consultation medical records and analytical intelligence to the admin panel.

---

## Architecture

```
medagenda/
├── back/                     # ASP.NET Core 10 — Minimal API
│   ├── Program.cs            # All endpoints in a single flat file (no controllers)
│   ├── Models/               # EF Core entities
│   ├── DTOs/                 # Input/output records
│   ├── Data/
│   │   └── AppDbContext.cs   # DbContext + automatic seed
│   └── Migrations/           # EF Core migrations
│
├── front/                    # Next.js 16 (App Router)
│   ├── app/
│   │   ├── login/            # Login · Registration · Password recovery
│   │   ├── consultas/        # Patient dashboard + medical records
│   │   ├── agendamento/      # 4-step scheduling wizard
│   │   ├── medico/           # Doctor dashboard + record registration
│   │   └── admin/            # Admin panel with analytics dashboard
│   ├── store/auth.ts         # Zustand + persist (localStorage)
│   └── lib/api.ts            # Typed HTTP client
│
└── .github/workflows/
    └── ci.yml                # Parallel CI: .NET 10 + Node 20
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | ASP.NET Core 10 · Minimal API |
| ORM | Entity Framework Core 10 |
| Database | SQL Server (LocalDB in dev) |
| Auth | JWT Bearer · BCrypt.Net-Next |
| Frontend | Next.js 16 · TypeScript |
| UI | Chakra UI v2 · Tailwind CSS 4 |
| State | Zustand (persist middleware) |
| CI/CD | GitHub Actions |

---

## Features

### Authentication
- Patient registration and login (email + password)
- Doctor and admin login via seed or admin panel registration
- JWT with roles `paciente`, `medico`, `admin` — 7-day expiration
- **Password recovery** in 2 steps: token generation (15-min TTL) + reset *(illustrative flow — in production the token would be sent by email)*

### Patient
- View appointments with real-time status
- Schedule via a 4-step wizard: specialty → doctor + date → time slot → confirmation
- Cancel appointments (only when status is `Scheduled`)
- **View medical records** for completed appointments (diagnosis, ICD-10, prescription, follow-up date)

### Doctor
- Dashboard with pending appointments and history
- Confirm appointments (`Scheduled → Confirmed`)
- **Register medical record** and complete the appointment in a single atomic operation:
  - Diagnosis (required)
  - ICD-10, Prescription, Clinical notes, Recommended follow-up
- Availability generated based on each doctor's **configurable consultation duration** (15 / 20 / 30 / 45 / 60 min)

### Admin
- **Analytics dashboard** including:
  - KPIs: total appointments, completed, pending, cancelled, and completion rate
  - Daily volume chart (last 7 days)
  - Status distribution donut chart with completion percentage
  - Appointments by specialty ranking (top 6)
  - Top 5 doctors by completed appointments
- Register doctors with configurable consultation duration (default 30 min)
- Register specialties
- Schedule appointments on behalf of patients
- Consolidated view of all appointments

### Business rules
- **Conflict detection**: blocks scheduling if the doctor already has an appointment at that time
- **Date validation**: rejects past appointments
- **Status machine**: `Scheduled → Confirmed → Completed` / `Scheduled → Cancelled`
- **1:1 medical record with appointment**: unique index on `AppointmentId`, cascade delete, idempotent upsert
- **Real duration per doctor**: `GenerateSlots()` uses `ConsultationDurationMinutes` from the database, not a hardcoded value

---

## Running locally

### Prerequisites

- .NET 10 SDK
- Node.js 20+
- SQL Server LocalDB (included with Visual Studio)
- `dotnet-ef` installed globally

```bash
dotnet tool install --global dotnet-ef
```

### Backend

```bash
cd medagenda/back
dotnet run
```

Starts at `http://localhost:5142`. On first run, EF Core applies all migrations and seeds the database:

| Role | Email | Password |
|---|---|---|
| Admin | admin@medagenda.dev | admin123 |
| Doctor | carlos@medagenda.dev | med123 |
| Doctor | ana@medagenda.dev | med123 |
| Doctor | joao@medagenda.dev | med123 |
| Patient | maria@email.com | pac123 |

Swagger available at `http://localhost:5142/swagger`.

### Frontend

```bash
cd medagenda/front
npm install
npm run dev
```

Access `http://localhost:3000`. All `/api/*` calls are proxied to `http://localhost:5142/*` via `next.config.ts`.

---

## API Reference

### Auth

| Method | Route | Auth | Description |
|---|---|---|---|
| `POST` | `/auth/register` | Public | Create patient account |
| `POST` | `/auth/login` | Public | Returns JWT + role |
| `POST` | `/auth/forgot-password` | Public | Generate recovery token (15-min TTL) |
| `POST` | `/auth/reset-password` | Public | Validate token and reset password |

### Specialties & Doctors

| Method | Route | Auth | Description |
|---|---|---|---|
| `GET` | `/especialidades` | Public | List specialties |
| `GET` | `/medicos?especialidadeId=1` | Public | List doctors with consultation duration |
| `GET` | `/medicos/{id}/disponibilidade?data=2025-07-10` | Public | Available slots based on doctor's duration |

### Appointments — Patient

| Method | Route | Auth | Description |
|---|---|---|---|
| `GET` | `/consultas` | `paciente` | Appointments for the logged-in patient |
| `POST` | `/consultas` | `paciente` | Schedule an appointment |
| `DELETE` | `/consultas/{id}` | `paciente` | Cancel an appointment |
| `GET` | `/consultas/{id}/prontuario` | `paciente` | View medical record |

### Appointments — Doctor

| Method | Route | Auth | Description |
|---|---|---|---|
| `GET` | `/medico/consultas` | `medico` | Appointments assigned to the logged-in doctor |
| `PUT` | `/consultas/{id}/confirmar` | `medico`, `admin` | Confirm appointment |
| `POST` | `/consultas/{id}/prontuario` | `medico`, `admin` | Register medical record and complete appointment |
| `GET` | `/consultas/{id}/prontuario` | `medico`, `admin` | View medical record |

### Admin

| Method | Route | Auth | Description |
|---|---|---|---|
| `GET` | `/admin/dashboard` | `admin` | KPIs, charts and rankings |
| `GET` | `/admin/consultas` | `admin` | All appointments |
| `POST` | `/admin/consultas` | `admin` | Schedule on behalf of a patient |
| `GET` | `/admin/pacientes` | `admin` | List all patients |
| `POST` | `/admin/medicos` | `admin` | Register doctor with consultation duration |
| `POST` | `/admin/especialidades` | `admin` | Register specialty |

---

## Data model

```
Especialidade       Medico                        Paciente
─────────────       ──────                        ────────
Id                  Id                            Id
Nome                Nome                          Nome
                    CRM (unique)                  Email (unique)
                    Email                         SenhaHash
                    SenhaHash
                    DuracaoConsultaMinutos
                    EspecialidadeId ──► Especialidade

Consulta                                  Prontuario
────────                                  ──────────
Id                                        Id
PacienteId ──► Paciente                   ConsultaId (unique) ──► Consulta
MedicoId   ──► Medico                     Diagnostico (required)
DataHora                                  CID
Status                                    Prescricao
Observacoes                               Observacoes
CriadoEm                                  RetornoRecomendado
Prontuario ◄── (1:1, cascade delete)      CriadoEm · AtualizadoEm
```

---

## CI/CD

GitHub Actions with two parallel jobs triggered on push/PR to `main` when files under `medagenda/**` change:

```yaml
backend:  .NET 10 · restore → build Release
frontend: Node 20 · npm ci → next build
```

---

## Technical decisions

| Decision | Reason |
|---|---|
| Flat Minimal API in `Program.cs` | Eliminates unnecessary abstraction layers; all logic is traceable in a single file |
| `MapInboundClaims = false` | Prevents the middleware from renaming `role` to the long WS-Federation URI, which breaks authorization |
| 1:1 medical record with unique index | Database-level integrity without application-layer validation; upsert stays idempotent |
| Slots generated server-side | Timezone consistency and prevention of client-side race conditions |
| `resetCSS={false}` on ChakraProvider | Prevents hydration mismatch on Next.js 16 caused by `GlobalStyle` injecting `<style>` tags inline during SSR |
| In-memory password recovery | Portfolio scope: no email service dependency; token returned in the response body with a clear demo warning |
| Zustand `persist` | Session survives page refresh without a server round-trip |
