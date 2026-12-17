/**
 * Why these Lighthouse reports do not measure the signed-in pages in `collect` (LHCI's config):
 * a missing run, a run that ended on another page, or an /api or /media request that failed.
 * Empty when every run is valid.
 */
export function findProblems(reports, { url: urls, numberOfRuns }) {
  const problems = [];
  for (const url of urls) {
    const runs = reports.filter((r) => r.requestedUrl === url);
    if (runs.length !== numberOfRuns) {
      problems.push(`${url}: expected ${numberOfRuns} reports, found ${runs.length}`);
    }
    for (const r of runs) {
      const run = `run at ${r.fetchTime}`;
      if (r.finalDisplayedUrl !== url) {
        problems.push(`${run}: measured ${r.finalDisplayedUrl} instead of ${url}`);
      }
      const calls = (r.audits['network-requests']?.details?.items ?? [])
        .map((i) => ({ path: new URL(i.url).pathname, status: i.statusCode }))
        .filter((c) => /^\/(api|media)\//.test(c.path));
      if (!calls.some((c) => c.path === '/api/auth/me')) {
        problems.push(`${run}: the page never called /api/auth/me`);
      }
      for (const c of calls) {
        if (c.status >= 200 && c.status < 400) continue;
        problems.push(`${run}: ${c.path} gave ${c.status > 0 ? c.status : 'no response'}`);
      }
    }
  }
  return problems;
}
