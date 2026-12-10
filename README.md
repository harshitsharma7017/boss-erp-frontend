# boss-erp-frontend

Frontend for the BOSS Fitness Gym ERP: one role-based React PWA (owner, admin, trainer, member)
built with Vite and TypeScript. It talks to the API in the sibling repo
[`boss-erp-backend`](../boss-erp-backend). Requirements and design documents are in the plain
folder `../docs` (not under version control).

Status: Sprint 0. Login (email + password), role guards, sidebar and tab layouts, i18n (en, hi) and the
PWA shell are in place; feature screens are placeholders.

## Prerequisites

- Node 24 (`nvm use` reads `.nvmrc`)
- The backend repo checked out next to this one (`../boss-erp-backend`) for `sync-contract` and local runs

## Setup

```sh
npm install
npm run sync-contract     # copies ../boss-erp-backend/src/contract into src/contract
```

## Running both repos locally

```sh
# terminal 1, in ../boss-erp-backend
npm install && cp .env.example .env
npm run dev:db            # MongoDB replica set on :27017
npm run seed              # QA data
npm run dev               # API on :4000

# terminal 2, here
npm run dev               # http://localhost:5173, proxies /api and /media to :4000
```

Sign in with a seeded email and the seed password, for example `owner@boss.local` /
`BossFitness#2026` (`SEED_PASSWORD` in the backend `.env`). Test accounts are listed in the backend
README. Users created from the Users screen get a one-time temporary password and must change it at
first sign-in.

## Scripts

| Script                   | What it does                                                          |
| ------------------------ | --------------------------------------------------------------------- |
| `npm run dev`            | Vite dev server with `/api` and `/media` proxy                        |
| `npm run build`          | Typed production build with PWA precache (`dist/`)                    |
| `npm run preview`        | Serve the build locally                                               |
| `npm run lint`           | ESLint (flat config, react-hooks, react-refresh)                      |
| `npm run format`         | Prettier write (`format:check` to verify)                             |
| `npm run typecheck`      | `tsc --noEmit`                                                        |
| `npm test`               | Vitest + Testing Library (excludes `e2e/`)                            |
| `npm run test:e2e`       | Playwright smoke: owner, admin, trainer, member log in through the UI |
| `npm run sync-contract`  | Copy the contract from the backend repo                               |
| `npm run generate-icons` | Regenerate PWA icons from `public/logo.svg`                           |

## Environment variables

See `.env.example` (copy to `.env.local`).

| Variable            | Purpose                                                                             |
| ------------------- | ----------------------------------------------------------------------------------- |
| `VITE_API_BASE_URL` | API base URL, default `/api`. Use a full URL when the API is on a sibling subdomain |

Hosting: web and API must share a registrable domain (for example `app.example.in` and
`api.example.in`, backend `COOKIE_DOMAIN=.example.in` and `WEB_ORIGINS=https://app.example.in`), or
sit behind one reverse proxy serving `/api`. Cross-site hosting is unsupported.

## Contract sync

The backend owns `src/contract` (zod schemas, roles, shift codes, audit actions). This repo keeps a
generated copy in `src/contract`, imported as `@contract`. After the backend contract changes, run
`npm run sync-contract` and commit the result. The script reads `$CONTRACT_SRC` or
`../boss-erp-backend/src/contract`, deletes stale files first, then copies. Never edit the copy.

## End-to-end test

`npm run test:e2e` starts Vite (port 5173) and runs `e2e/smoke.spec.ts` against the live API on
`localhost:4000`: each seed role signs in through the UI, gets the right layout (sidebar for owner
and admin, bottom tabs for trainer and member), a trainer is blocked from owner routes, and an
owner creates a member who logs in with the temporary password and is forced to change it.
Set `SEED_PASSWORD` if the API was seeded with a password other than the default. First run: `npx playwright install chromium`.

## CI

`.github/workflows/ci.yml` has `checks` (lint, format, typecheck, test, build), `contract-check`
(diffs `src/contract` against the backend repo) and `e2e` (starts the backend with a
mongodb-memory-server replica set, seeds, then runs Playwright). The last two need repository secrets:

- `API_REPO`: `owner/boss-erp-backend`
- `API_REPO_TOKEN`: fine-grained personal access token with Contents: Read-only on the backend repo only

Both jobs are skipped on pull requests from forks, which receive no secrets.

## Layout

```
src/contract   generated copy of the backend contract (do not edit)
src/lib        api client, auth context     src/layouts, src/admin   role layouts
src/pages      screens                      src/i18n   en and hi strings
e2e            Playwright tests             scripts    sync-contract
```
