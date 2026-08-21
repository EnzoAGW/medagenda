# MedAgenda — Interactive Demo

A standalone build of the MedAgenda frontend with the backend swapped for an
in-browser fake: `lib/mock-fetch.ts` patches `window.fetch` so every call to
`/api/...` resolves against an in-memory dataset (`lib/mock-data.ts`) instead
of hitting the real .NET API and Postgres database. No server, no database —
click around freely, nothing you do here can break anything.

This folder is deployed independently to Vercel; it does not affect
`../front` or `../back`, which still talk to the real backend.

## What's mocked

- `lib/mock-data.ts` — the fake dataset (specialties, doctors, patients,
  appointments, medical records) plus the business logic that would normally
  live in the API: slot availability, booking conflict checks, dashboard
  aggregation, and a working (fake) password-reset flow.
- `lib/mock-fetch.ts` — intercepts every `fetch("/api/...")` call app-wide
  (patched once in `app/providers.tsx`, before any component fetches) and
  routes it to the matching `mock-data` function, with a randomized delay so
  it still feels like a real request. No page or `lib/api.ts` code was changed.

Data resets on every full page reload (it's an in-memory array, not a database).

## Demo login

The login page already surfaces these on-screen — they're seeded to match:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@medagenda.dev` | `admin123` |
| Médico | `carlos@medagenda.dev` | `med123` |
| Paciente | `maria@email.com` | `pac123` |

"Esqueci minha senha" also works end to end — the reset token is generated
in-memory and shown on screen (same as the real app's demo-mode behavior).

## Local preview

```bash
npm install
npm run dev
```

## Deploying

Standard Next.js app — deploys to Vercel with zero extra config (Root
Directory = `demo`).
