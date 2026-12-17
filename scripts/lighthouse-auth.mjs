// Signed-in Lighthouse run for /member/feed (lighthouserc.feed.json), or another config via LHCI_CONFIG
// (lighthouserc.home.json audits /member/home).
// Needs the API seeded and running, and SEED_PASSWORD in the environment. LHCI_API_URL (default
// http://localhost:4000) is the only API setting: the login and the audited page both use it.
//
// Logs in as a seeded member, then puts a small local proxy in front of the API that adds the session
// cookie to every request, and points `vite preview` at it. So /api and /media are signed in whichever
// Chrome makes the request. Do not set the cookies in the browser instead: LHCI shares one Chrome
// between runs, and when it exits (desktop Chrome quits a headless session after about 30 s)
// Lighthouse silently starts a new one with an empty profile, which audits the login page.
//
// Exit codes: 1 = over budget, 2 = nothing valid was measured (see lighthouse-check.mjs).
import { spawn } from 'node:child_process';
import { readdirSync, readFileSync, rmSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { findProblems } from './lighthouse-check.mjs';

const REPORTS = '.lighthouseci';
const invalid = (message) => {
  console.error(`\nlighthouse-auth: INVALID RUN, ignore any scores above.\n${message}`);
  process.exit(2);
};

// Reports of an earlier run must never pass for this one.
rmSync(REPORTS, { recursive: true, force: true });

const api = new URL(
  process.env.LHCI_API_URL ?? process.env.API_PROXY_TARGET ?? 'http://localhost:4000',
);
const email = process.env.LHCI_EMAIL ?? 'aarav@boss.local';
const password = process.env.SEED_PASSWORD;
if (!password) invalid('Set SEED_PASSWORD (the password the API was seeded with).');

const configFile = process.env.LHCI_CONFIG ?? 'lighthouserc.feed.json';
const { collect } = JSON.parse(readFileSync(configFile, 'utf8')).ci;

const call = async (path, init) => {
  const name = `${init?.method ?? 'GET'} ${new URL(path, api)}`;
  const res = await fetch(new URL(path, api), init).catch((e) =>
    invalid(`${name} failed: ${e.cause?.message || e.cause?.code || e.message}. Is the API up?`),
  );
  if (!res.ok) invalid(`${name} gave ${res.status} (signing in as ${email}).`);
  return res;
};
const cookiesOf = (res) => res.headers.getSetCookie().map((c) => c.split(';')[0]); // "name=value"

const csrfRes = await call('/api/auth/csrf');
const { csrfToken } = await csrfRes.json();
const login = await call('/api/auth/login', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-CSRF-Token': csrfToken,
    Cookie: cookiesOf(csrfRes).join('; '),
  },
  body: JSON.stringify({ email, password }),
});
// The page gets its own csrf cookie; only the session is added.
const session = cookiesOf(login).filter((c) => !c.startsWith('csrf='));

const proxy = http.createServer((req, res) => {
  const upstream = (api.protocol === 'https:' ? https : http).request(
    new URL(req.url, api),
    {
      method: req.method,
      headers: {
        ...req.headers,
        host: api.host,
        cookie: [req.headers.cookie, ...session].filter(Boolean).join('; '),
      },
    },
    (r) => {
      res.writeHead(r.statusCode, r.headers);
      r.pipe(res);
    },
  );
  upstream.on('error', () => (res.headersSent ? res.destroy() : res.writeHead(502).end()));
  req.pipe(upstream);
});
await new Promise((resolve) => proxy.listen(0, '127.0.0.1', resolve));

const lhci = (command) =>
  new Promise((resolve) => {
    spawn('npx', ['--yes', '@lhci/cli@0.15', command, `--config=${configFile}`], {
      stdio: 'inherit',
      env: { ...process.env, API_PROXY_TARGET: `http://127.0.0.1:${proxy.address().port}` },
    })
      .on('error', () => resolve(1))
      .on('exit', (code) => resolve(code ?? 1));
  });

if ((await lhci('collect')) !== 0) invalid('Lighthouse could not finish its runs (see above).');

const reports = readdirSync(REPORTS)
  .filter((f) => /^lhr-\d+\.json$/.test(f))
  .map((f) => JSON.parse(readFileSync(`${REPORTS}/${f}`, 'utf8')));
const problems = findProblems(reports, collect);
if (problems.length) invalid(problems.map((p) => `- ${p}`).join('\n'));
console.log(`lighthouse-auth: all ${reports.length} runs measured the signed-in page.`);

process.exit(await lhci('assert'));
