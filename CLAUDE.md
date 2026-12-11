# BOSS Fitness Gym ERP: frontend (boss-erp-frontend)

This repo is the role-based React PWA (React 19, Vite, TypeScript; owner, admin, trainer, member).
The API is a separate repo: the sibling folder `../boss-erp-backend`. Project documents
(requirements, design tokens, QA plan, `decisions.md`, `open-questions.md`) live in the plain
folder `../docs`, which is not in either repo.

Rules:

- The backend owns the contract and every business rule. `src/contract/` is a generated copy of
  `../boss-erp-backend/src/contract`: never edit it by hand. Change it in the backend, then run
  `npm run sync-contract` (CI diffs the two). Import it as `@contract`.
- Business rules (roster cover, 48-hour, weekly-off, flags) never live in the frontend; render
  what the API returns.
- Never show or request phone numbers on buddy or feed screens (the API never returns them).
- Sign-in is email + password; no sign-up screen. Staff create users on the Users screen and hand over
  the one-time temporary password (never store it); users must change it at first sign-in.
- Every task has acceptance criteria in `../docs`; write tests for them.
- Delegate design and planning to architect, coding to implementer, bugs to debugger
  (`.claude/agents/`).
- Keep the service worker and manifest in this repo (`vite.config.ts`, `public/`); run the
  Lighthouse audit before merging UI changes (set up in a later sprint).

## Commands

- `npm install` (Node 24, see .nvmrc)
- `npm run dev` Vite on :5173, proxies `/api` and `/media` to http://localhost:4000
- `npm run sync-contract` copy the contract from the backend repo (or `$CONTRACT_SRC`)
- `npm run lint`, `format:check`, `typecheck`, `test`, `build` are the CI gates
- `npm run test:e2e` Playwright smoke and roster specs; needs the backend seeded today and running on :4000 (logins like owner@boss.local, password `SEED_PASSWORD`). Set `E2E_PORT` to use a port other than 5173. For a separate stack set `API_PROXY_TARGET` (e.g. `http://localhost:4010`) and seed a different database (`boss_e2e`) with its own `MEDIA_DIR`; `profile.spec.ts` is not re-runnable on one seed.
