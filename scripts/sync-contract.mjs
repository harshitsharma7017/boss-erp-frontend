// Copies the API contract (zod schemas, roles, shift codes) from the backend repo into src/contract.
// Source: $CONTRACT_SRC, or ../boss-erp-backend/src/contract relative to this repo's root.
// The backend owns the contract; never edit src/contract by hand.
import { cpSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '..');
const src = resolve(root, process.env.CONTRACT_SRC ?? '../boss-erp-backend/src/contract');
const dest = resolve(root, 'src/contract');

if (!existsSync(src) || readdirSync(src).length === 0) {
  console.error(`sync-contract: source not found or empty: ${src}`);
  console.error('Set CONTRACT_SRC to the backend src/contract folder.');
  process.exit(1);
}

rmSync(dest, { recursive: true, force: true }); // delete stale files first
cpSync(src, dest, { recursive: true });
console.log(`sync-contract: ${src} -> ${dest}`);
