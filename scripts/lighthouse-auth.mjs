// Signed-in Lighthouse run for /member/feed (lighthouserc.feed.json), or another config via LHCI_CONFIG
// (lighthouserc.home.json audits /member/home).
// Logs in as a seeded member through the API, then sets the session cookies in the Chrome that
// Lighthouse drives (an LHCI puppeteerScript). A Cookie extraHeader reached the API calls but not the
// image requests (/media/* gave 401, so the feed painted text instead of photos). `vite preview`
// proxies /api and /media to the API.
// Needs the API seeded and running (default http://localhost:4000) and SEED_PASSWORD in the environment.
// The cookies go into a temporary script file (mode 600, deleted afterwards), not argv.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';

const api = (process.env.LHCI_API_URL ?? 'http://localhost:4000').replace(/\/+$/, '');
const email = process.env.LHCI_EMAIL ?? 'aarav@boss.local';
const password = process.env.SEED_PASSWORD;
if (!password) {
  console.error('lighthouse-auth: set SEED_PASSWORD (the password the API was seeded with).');
  process.exit(1);
}

const configFile = process.env.LHCI_CONFIG ?? 'lighthouserc.feed.json';
const cookiesOf = (res) => res.headers.getSetCookie().map((c) => c.split(';')[0]); // "name=value"

const csrfRes = await fetch(`${api}/api/auth/csrf`);
if (!csrfRes.ok) {
  console.error(`lighthouse-auth: GET /api/auth/csrf gave ${csrfRes.status}`);
  process.exit(1);
}
const { csrfToken } = await csrfRes.json();
const jar = new Map(cookiesOf(csrfRes).map((c) => c.split(/=(.*)/s).slice(0, 2)));
const header = () => [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
const previewUrl = new URL(JSON.parse(readFileSync(configFile, 'utf8')).ci.collect.url[0]).origin;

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

const config = JSON.parse(readFileSync(configFile, 'utf8'));
const dir = mkdtempSync(join(tmpdir(), 'lhci-'));
const script = join(dir, 'login.cjs');
const cookies = [...jar].map(([name, value]) => ({ name, value, url: previewUrl }));
writeFileSync(
  script,
  `module.exports = async (browser) => {
  const page = await browser.newPage();
  await page.setCookie(...${JSON.stringify(cookies)});
  await page.close();
};
`,
  { mode: 0o600 },
);
// LHCI joins this path to the working directory, so it must be relative.
config.ci.collect.puppeteerScript = relative(process.cwd(), script);
const file = join(dir, 'lighthouserc.json');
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
