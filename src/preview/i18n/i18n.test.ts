import { describe, expect, it } from 'vitest';
import en from './en.json';
import hi from './hi.json';

const flat = (obj: Record<string, unknown>, prefix = ''): [string, unknown][] =>
  Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === 'object'
      ? flat(v as Record<string, unknown>, `${prefix}${k}.`)
      : ([[`${prefix}${k}`, v]] as [string, unknown][]),
  );

describe('preview i18n bundles', () => {
  it('en and hi have the same keys', () => {
    expect(
      flat(hi)
        .map(([k]) => k)
        .sort(),
    ).toEqual(
      flat(en)
        .map(([k]) => k)
        .sort(),
    );
  });

  it('have no empty strings', () => {
    for (const file of [en, hi]) {
      expect(flat(file).filter(([, v]) => typeof v !== 'string' || v.trim() === '')).toEqual([]);
    }
  });
});
