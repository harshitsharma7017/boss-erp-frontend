// Lint guard for Stitch v3: CSS modules use design tokens only (src/styles/tokens.css).
// Fails on a raw hex colour or a [data-theme] selector in src/**/*.module.css.
// A hex value is allowed only with a `hex-ok:` comment on the same or the previous line, stating why
// (for example the QR quiet zone, which stays white in both themes).
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..', 'src');
const HEX = /#[0-9a-f]{3,8}\b/i;
const problems = [];

function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith('.module.css')) check(full);
  }
}

function check(file) {
  const lines = readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, i) => {
    const where = `${path.relative(process.cwd(), file)}:${i + 1}`;
    if (line.includes('[data-theme')) problems.push(`${where} [data-theme] selector (use a token)`);
    if (HEX.test(line) && !/hex-ok:/.test(line) && !/hex-ok:/.test(lines[i - 1] ?? '')) {
      problems.push(`${where} raw hex colour (use a token): ${line.trim()}`);
    }
  });
}

walk(root);
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
