import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(path.resolve(process.cwd(), 'src/styles/motion.module.css'), 'utf8');
const ruleBlock = css.slice(0, css.indexOf('@keyframes'));

describe('motion kit', () => {
  it('runs every entrance animation only when reduced motion is not requested', () => {
    const gate = '@media (prefers-reduced-motion: no-preference) {';
    expect(ruleBlock.indexOf(gate)).toBeGreaterThan(-1);
    const before = ruleBlock.slice(0, ruleBlock.indexOf(gate));
    expect(before).not.toMatch(/animation\s*:/);
    // The gated block runs to the end of the rules, so no animation sits outside it.
    expect(ruleBlock.trimEnd().endsWith('}')).toBe(true);
    expect((ruleBlock.match(/animation\s*:/g) ?? []).length).toBeGreaterThan(0);
  });

  it('moves only opacity, translate and scale (no layout properties, so no layout shift)', () => {
    const frames = css.slice(css.indexOf('@keyframes'));
    const props = [...frames.matchAll(/^\s+([a-z-]+)\s*:/gm)].map((m) => m[1]);
    expect(new Set(props)).toEqual(new Set(['opacity', 'translate', 'scale']));
  });

  it('holds only the start frame (fill "backwards"), so hover and press transforms still work', () => {
    const fills = [...ruleBlock.matchAll(/animation:[^;]+;/g)].map((m) => m[0]);
    for (const f of fills.filter((x) => !x.includes('reveal'))) expect(f).toMatch(/backwards;$/);
  });
});
