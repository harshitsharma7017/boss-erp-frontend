/**
 * Acceptance test for the contrast criterion (docs/design/stitch-v3-plan.md, section 1).
 * Parses the dark :root block and the ivory [data-theme='light'] block of tokens.css and asserts every
 * pair from the plan: >= 4.5:1 for text, >= 3:1 for UI parts and graphics (WCAG 2.x, sRGB luminance).
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// Vitest runs from the repo root.
const css = readFileSync(path.resolve(process.cwd(), 'src/styles/tokens.css'), 'utf8');

type Tokens = Map<string, string>;

function block(selector: string): Tokens {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`no ${selector} block`);
  const end = css.indexOf('\n}', start);
  const body = css.slice(start, end).replace(/\/\*[\s\S]*?\*\//g, '');
  const map: Tokens = new Map();
  for (const m of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) map.set(m[1]!, m[2]!.trim());
  return map;
}

const dark = block(':root');
// The light block overrides :root; anything it does not set (the sidebar) is inherited.
const light: Tokens = new Map([...dark, ...block("[data-theme='light']")]);

function resolve(tokens: Tokens, name: string, seen = 0): string {
  const raw = tokens.get(name);
  if (!raw) throw new Error(`token ${name} missing`);
  const ref = /^var\((--[\w-]+)\)$/.exec(raw);
  if (ref && seen < 10) return resolve(tokens, ref[1]!, seen + 1);
  return raw;
}

function luminance(hex: string): number {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new Error(`not a 6-digit hex colour: ${hex}`);
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(m[1]!.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1! + 0.05) / (l2! + 0.05);
}

const TEXT = 4.5;
const UI = 3;
type Pair = [fg: string, bg: string, min: number];

const both: Pair[] = [
  // 1a. Surfaces and text
  ...['--bg', '--surface', '--surface-2'].flatMap((bg): Pair[] => [
    ['--text', bg, TEXT],
    ['--text-2', bg, TEXT],
    ['--text-3', bg, TEXT],
    ['--field-border', bg, UI],
    ['--primary-text', bg, TEXT],
    ['--focus', bg, UI],
  ]),
  ['--on-secondary', '--secondary', TEXT],
  // 1b. Brand
  ['--on-primary', '--primary', TEXT],
  ['--on-primary', '--primary-hover', TEXT],
  ['--primary-edge', '--surface', UI],
  ['--primary-edge', '--bg', UI],
  ['--focus-on-dark', '--sidebar-bg', UI],
  // 1c. Sidebar and phone top bar
  ['--sidebar-text', '--sidebar-bg', TEXT],
  ['--sidebar-text', '--sidebar-active', TEXT],
  ['--sidebar-active-text', '--sidebar-active', TEXT],
  ['--sidebar-active-text', '--sidebar-bg', TEXT],
  ['--primary', '--sidebar-active', UI],
  ['--primary', '--sidebar-bg', UI],
  // 1c2. Phone app bar and drawer follow the theme (obsidian in dark, ivory in light)
  ...['--bar-bg', '--bar-active'].flatMap((bg): Pair[] => [
    ['--bar-text', bg, TEXT],
    ['--bar-active-text', bg, TEXT],
    ['--bar-accent', bg, UI],
  ]),
  ['--bar-focus', '--bar-bg', UI],
  // 1d. Semantics
  ['--success', '--surface', UI],
  ['--success-text', '--surface', TEXT],
  ['--success-text', '--surface-2', TEXT],
  ['--on-success-container', '--success-container', TEXT],
  ['--warning', '--surface', UI],
  ['--on-warning', '--warning', TEXT], // count badges and the Review queue link
  ['--warning-text', '--surface', TEXT],
  ['--warning-text', '--surface-2', TEXT],
  ['--on-warning-container', '--warning-container', TEXT],
  ['--critical', '--surface', UI],
  ['--critical', '--surface-2', UI],
  ['--on-critical', '--critical', TEXT],
  ['--critical-text', '--surface', TEXT],
  ['--critical-text', '--surface-2', TEXT],
  ['--on-critical-container', '--critical-container', TEXT],
  ['--info', '--surface', UI],
  ['--info', '--surface-2', UI],
  ['--info-text', '--surface', TEXT],
  ['--info-text', '--surface-2', TEXT],
  ['--on-info-container', '--info-container', TEXT],
  // 1e. Shift pills (text on pill) and chart bars (graphics on surface)
  ['--shift-morning-fg', '--shift-morning-bg', TEXT],
  ['--shift-evening-fg', '--shift-evening-bg', TEXT],
  ['--shift-split-fg', '--shift-split-bg', TEXT],
  ['--shift-custom-fg', '--shift-custom-bg', TEXT],
  ['--shift-off-fg', '--surface', TEXT], // the Off pill is transparent on the card surface
  ['--shift-off-bd', '--surface', UI],
  ['--bar-morning', '--surface', UI],
  ['--bar-evening', '--surface', UI],
  ['--bar-short', '--surface', UI],
  // 1f. Home v2: nutrition card text and graphics on the rich surface; streak tint text
  ['--rich-text', '--rich-bg', TEXT],
  ['--rich-text-2', '--rich-bg', TEXT],
  ...['--ring-calories', '--ring-protein', '--bar-carbs', '--bar-fat'].map((fg): Pair => [
    fg,
    '--rich-bg',
    UI,
  ]),
  // Profile: XP card text and gold bar; badge glyphs on their hexagon fills
  ['--rich-text', '--xp-bg', TEXT],
  ['--rich-text-2', '--xp-bg', TEXT],
  ['--ring-calories', '--xp-bg', UI],
  ['--ring-calories', '--xp-track', UI],
  ...['--ring-calories', '--ring-protein', '--bar-carbs', '--bar-fat'].map((bg): Pair => [
    '--on-primary',
    bg,
    UI,
  ]),
  ['--text', '--streak-bg', TEXT],
  ['--text-2', '--streak-bg', TEXT],
  ['--primary-text', '--streak-bg', TEXT],
  ['--primary-edge', '--streak-bg', UI],
  // 1g. Home water card: blue drops (owner-approved exception to the no-blue rule)
  ...['--water-bg', '--surface'].flatMap((bg): Pair[] => [
    ['--water', bg, UI],
    ['--water-empty', bg, UI],
  ]),
  ['--text', '--water-bg', TEXT],
  ['--text-2', '--water-bg', TEXT],
  ['--text-3', '--water-bg', TEXT],
  ['--primary-text', '--water-bg', TEXT],
];

const darkOnly: Pair[] = [
  // In dark, --secondary also sits behind ordinary text.
  ['--text', '--secondary', TEXT],
  ['--text-2', '--secondary', TEXT],
  ['--text-3', '--secondary', TEXT],
  ['--primary-text', '--sidebar-bg', TEXT],
  ['--focus', '--sidebar-bg', UI],
];

describe.each([
  ['dark (default)', dark, [...both, ...darkOnly]],
  ['ivory light', light, both],
] as const)('%s token contrast', (_name, tokens, pairs) => {
  it.each(pairs.map(([fg, bg, min]) => [fg, bg, min]))('%s on %s >= %s:1', (fg, bg, min) => {
    const ratio = contrast(resolve(tokens, fg), resolve(tokens, bg));
    expect(ratio).toBeGreaterThanOrEqual(min);
  });
});

describe('token structure', () => {
  it('keeps the sidebar obsidian in both themes (sidebar tokens only in :root)', () => {
    const lightOnly = block("[data-theme='light']");
    expect([...lightOnly.keys()].filter((k) => k.startsWith('--sidebar'))).toEqual([]);
    expect(lightOnly.has('--focus-on-dark')).toBe(false);
  });

  it('lets the phone app bar and drawer follow the theme: ivory surfaces in light, obsidian in dark', () => {
    expect(resolve(light, '--bar-bg')).toBe(resolve(light, '--surface'));
    expect(resolve(light, '--bar-text')).toBe(resolve(light, '--text-2'));
    expect(resolve(dark, '--bar-bg')).toBe(resolve(dark, '--sidebar-bg'));
    expect(resolve(dark, '--bar-active-text')).toBe(resolve(dark, '--sidebar-active-text'));
  });

  it('themes the app bar and drawer through the --bar-* tokens only, with no raw colours', () => {
    const shell = readFileSync(
      path.resolve(process.cwd(), 'src/shell/AppShell.module.css'),
      'utf8',
    );
    const remap = /\.appBar,\s*\.drawer \{([^}]*)\}/.exec(shell)?.[1] ?? '';
    for (const name of ['bg', 'active', 'text', 'active-text', 'border', 'ring']) {
      expect(remap).toContain(`--sidebar-${name}: var(--bar-${name});`);
    }
    expect(remap).toContain('--focus-on-dark: var(--bar-focus);');
    expect(remap).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    const appBar = /\n\.appBar \{([^}]*)\}/.exec(shell)?.[1] ?? '';
    expect(appBar).toContain('background: color-mix(in srgb, var(--sidebar-bg) 90%, transparent)');
    expect(appBar).toContain('border-bottom: 1px solid var(--sidebar-border)');
  });

  it('never uses pure white for the ivory surface', () => {
    expect(resolve(light, '--surface').toLowerCase()).not.toBe('#ffffff');
  });

  it('rejects the v3 values the plan adjusted (D8)', () => {
    expect(contrast('#8c8274', resolve(dark, '--surface-2'))).toBeLessThan(TEXT);
    expect(contrast(resolve(dark, '--primary'), resolve(light, '--surface'))).toBeLessThan(UI);
  });
});
