// Signed-in Lighthouse run for /member/feed (lighthouserc.feed.json).
// Logs in as a seeded member through the API, then passes the session cookies to Lighthouse as an
// extra header on every request. `vite preview` proxies /api and /media to the API.
// Needs the API seeded and running (default http://localhost:4000) and SEED_PASSWORD in the environment.
// The cookie header goes into a temporary config file (mode 600, deleted afterwards), not argv.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const api = (process.env.LHCI_API_URL ?? 'http://localhost:4000').replace(/\/+$/, '');
const email = process.env.LHCI_EMAIL ?? 'aarav@boss.local';
const password = process.env.SEED_PASSWORD;
if (!password) {
  console.error('lighthouse-auth: set SEED_PASSWORD (the password the API was seeded with).');
  process.exit(1);
}

const cookiesOf = (res) => res.headers.getSetCookie().map((c) => c.split(';')[0]); // "name=value"

const csrfRes = await fetch(`${api}/api/auth/csrf`);
if (!csrfRes.ok) {
  console.error(`lighthouse-auth: GET /api/auth/csrf gave ${csrfRes.status}`);
  process.exit(1);
}
const { csrfToken } = await csrfRes.json();
const jar = new Map(cookiesOf(csrfRes).map((c) => c.split(/=(.*)/s).slice(0, 2)));
const header = () => [...jar].map(([k, v]) => `${k}=${v}`).join('; ');

const login = await fetch(`${api}/api/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken, Cookie: header() },
  body: JSON.stringify({ email, password }),
});
if (!login.ok) {
  console.error(`lighthouse-auth: login as ${email} gave ${login.status}`);
  process.exit(1);
}
for (const c of cookiesOf(login)) {
  const [k, v] = c.split(/=(.*)/s);
  jar.set(k, v);
}

const config = JSON.parse(readFileSync('lighthouserc.feed.json', 'utf8'));
config.ci.collect.settings.extraHeaders = { Cookie: header() };
const dir = mkdtempSync(join(tmpdir(), 'lhci-'));
const file = join(dir, 'lighthouserc.feed.json');
writeFileSync(file, JSON.stringify(config), { mode: 0o600 });

let status;
try {
  status =
    spawnSync('npx', ['--yes', '@lhci/cli@0.15', 'autorun', `--config=${file}`], {
      stdio: 'inherit',
    }).status ?? 1;
} finally {
  rmSync(dir, { recursive: true, force: true });
}
process.exit(status);
