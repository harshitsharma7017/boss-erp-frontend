// Builds the web app for the Capacitor shells: VITE_NATIVE=1, no service worker, output in dist-native,
// then `cap sync` copies it into android/ and ios/. The API must be a full URL (the app runs from its
// own origin): set VITE_API_BASE_URL, e.g. https://api.example.in/api. Plain http is allowed only for a
// local API on a development build (Android emulator: http://10.0.2.2:4000/api).
import { spawnSync } from 'node:child_process';

const base = process.env.VITE_API_BASE_URL ?? '';
let url;
try {
  url = new URL(base);
} catch {
  console.error(
    "build:native: set VITE_API_BASE_URL to the API's full URL, e.g. https://api.example.in/api",
  );
  process.exit(1);
}
if (url.protocol !== 'https:') {
  const local = ['localhost', '127.0.0.1', '10.0.2.2'].includes(url.hostname);
  if (!(url.protocol === 'http:' && local)) {
    console.error(`build:native: ${url.origin} must use https (http only for a local API)`);
    process.exit(1);
  }
  console.warn(`build:native: using plain http (${url.origin}); development only`);
}

const run = (cmd, args) => {
  const r = spawnSync(cmd, args, {
    stdio: 'inherit',
    env: { ...process.env, VITE_NATIVE: '1' },
    shell: process.platform === 'win32',
  });
  if (r.status !== 0) process.exit(r.status ?? 1);
};
run('npx', ['vite', 'build', '--outDir', 'dist-native', '--emptyOutDir']);
if (!process.argv.includes('--no-sync')) run('npx', ['cap', 'sync']);
