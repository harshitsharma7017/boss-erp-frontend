import { describe, expect, it } from 'vitest';
import { markPure } from './pureContractPlugin';

describe('markPure', () => {
  it('wraps top-level values and leaves functions and their bodies alone', () => {
    const out = markPure(
      `export const a = base.optional();\nconst b = [1, 2];\nexport const f = (x) => x.trim();\nexport function g() { const c = h(); return c; }`,
    );
    expect(out).toContain('export const a = /* @__PURE__ */ (() => (base.optional()))();');
    expect(out).toContain('const b = /* @__PURE__ */ (() => ([1, 2]))();');
    expect(out).toContain('export const f = (x) => x.trim();');
    expect(out).toContain('const c = h();');
  });
});
