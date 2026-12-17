import { describe, expect, it } from 'vitest';
import { findProblems } from './lighthouse-check.mjs';

const url = 'http://localhost:4173/member/home';
const collect = { url: [url], numberOfRuns: 3 };
const report = (
  o = {},
  calls = { '/api/auth/me': 200, '/api/feed': 200, '/media/u/a.webp': 200 },
) => ({
  requestedUrl: url,
  finalDisplayedUrl: url,
  fetchTime: 'T1',
  audits: {
    'network-requests': {
      details: {
        items: [
          { url, statusCode: 200 },
          ...Object.entries(calls).map(([path, statusCode]) => ({
            url: `http://localhost:4173${path}`,
            statusCode,
          })),
        ],
      },
    },
  },
  ...o,
});
const login = 'http://localhost:4173/login';

describe('findProblems', () => {
  it('accepts a batch where every run measured the signed-in page', () => {
    expect(findProblems([report(), report(), report()], collect)).toEqual([]);
  });

  it.each([401, 502])('rejects a batch where one run got %i and ended on /login', (status) => {
    const bad = report({ finalDisplayedUrl: login }, { '/api/auth/me': status });
    expect(findProblems([report(), report(), bad], collect)).toEqual([
      `run at T1: measured ${login} instead of ${url}`,
      `run at T1: /api/auth/me gave ${status}`,
    ]);
  });

  it('rejects failed API and photo requests on the right page', () => {
    const calls = { '/api/auth/me': 200, '/api/feed': -1, '/media/u/a.webp': 401 };
    expect(findProblems([report(), report(), report({}, calls)], collect)).toEqual([
      'run at T1: /api/feed gave no response',
      'run at T1: /media/u/a.webp gave 401',
    ]);
  });

  it('rejects missing runs, and a page that never asked who is signed in', () => {
    expect(findProblems([], collect)).toEqual([`${url}: expected 3 reports, found 0`]);
    expect(findProblems([report(), report(), report({}, {})], collect)).toEqual([
      'run at T1: the page never called /api/auth/me',
    ]);
  });
});
