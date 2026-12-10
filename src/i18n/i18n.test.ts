import { describe, expect, it } from 'vitest';
import en from './en.json';
import hi from './hi.json';

const keys = (obj: Record<string, unknown>, prefix = ''): string[] =>
  Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === 'object'
      ? keys(v as Record<string, unknown>, `${prefix}${k}.`)
      : [`${prefix}${k}`],
  );

describe('i18n', () => {
  it('en.json and hi.json have identical keys', () => {
    expect(keys(hi).sort()).toEqual(keys(en).sort());
  });

  it('has no empty strings', () => {
    for (const [name, file] of [
      ['en', en],
      ['hi', hi],
    ] as const) {
      const empty = keys(file).filter((k) => {
        const value = k
          .split('.')
          .reduce<unknown>((o, p) => (o as Record<string, unknown>)[p], file);
        return value === '';
      });
      expect(empty, name).toEqual([]);
    }
  });
});
