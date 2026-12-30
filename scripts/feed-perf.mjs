// Community feed on a simulated low-end phone (docs/qa/feed-r3-checklist.md, F-01 to F-03): slow 4G,
// a slowed CPU, 100+ posts and a 12 MP photo. A simulation, not the device run the checklist asks for.
//
// Needs the web app served from a production build with a seeded API behind it, e.g.
//   API_PROXY_TARGET=http://localhost:4110 npm run preview -- --port 4173
//   FEED_URL=http://localhost:4173 SEED_PASSWORD=... npm run perf:feed
// It publishes a post, so never point it at a database with real members.
// FEED_ONLY=open,scroll,upload picks parts; FEED_CPU is the CPU slowdown (default 4).
// The service worker is blocked: Chrome does not throttle its requests, so photos would look instant.
// Exit codes: 1 = a target was missed, 2 = the run itself failed.
/* global window, document, requestAnimationFrame */
import net from 'node:net';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const target = new URL(process.env.FEED_URL ?? 'http://localhost:4173');
const email = process.env.FEED_EMAIL ?? 'aarav@boss.local';
const password = process.env.SEED_PASSWORD;
const cpu = Number(process.env.FEED_CPU ?? 4);
const only = (process.env.FEED_ONLY ?? 'open,scroll,upload').split(',');
const POSTS = 110;
const SLOW_4G = {
  offline: false,
  latency: 150,
  downloadThroughput: 1.6e6 / 8,
  uploadThroughput: 750e3 / 8,
};

if (!password) {
  console.error('Set SEED_PASSWORD (the password the API was seeded with).');
  process.exit(2);
}

const results = [];
const check = (id, what, value, limit, ok) => results.push({ id, what, value, limit, ok });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const seconds = (ms) => `${(ms / 1000).toFixed(2)} s`;
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

// The browser talks to the app through this relay, so a dropped network really cuts open connections.
let cut = false;
const sockets = new Set();
const relay = net.createServer((client) => {
  if (cut) return client.destroy();
  const server = net.connect(Number(target.port || 80), target.hostname);
  for (const [a, b] of [
    [client, server],
    [server, client],
  ]) {
    sockets.add(a);
    a.pipe(b);
    a.on('error', () => b.destroy());
    a.on('close', () => {
      sockets.delete(a);
      b.destroy();
    });
  }
});
await new Promise((resolve) => relay.listen(0, 'localhost', resolve));
const base = `http://localhost:${relay.address().port}`;
const setCut = (on) => {
  cut = on;
  if (on) for (const s of sockets) s.destroy();
};

const browser = await chromium.launch({ args: ['--enable-precise-memory-info'] });
const phone = {
  viewport: { width: 360, height: 640 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  baseURL: base,
  serviceWorkers: 'block',
};

async function signedIn() {
  const context = await browser.newContext(phone);
  const { csrfToken } = await (await context.request.get('/api/auth/csrf')).json();
  const res = await context.request.post('/api/auth/login', {
    headers: { 'X-CSRF-Token': csrfToken },
    data: { email, password },
  });
  if (!res.ok()) throw new Error(`sign-in gave ${res.status()}`);
  return context.storageState().finally(() => context.close());
}

async function slowPhone(storageState) {
  const context = await browser.newContext({ ...phone, storageState });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', SLOW_4G);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  return { context, page, cdp };
}

/** F-02: cold open. The first post's photo is on screen, and nothing jumps. */
async function coldOpen(storageState) {
  const { context, page } = await slowPhone(storageState);
  await page.addInitScript(() => {
    window.__cls = 0;
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value;
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await page.goto('/member/feed');
  const photo = await page.waitForFunction(() => {
    const img = document.querySelector('[role=feed] article img[fetchpriority=high]');
    return img?.complete && img.naturalWidth > 0 ? performance.now() : 0;
  });
  const out = { photoMs: await photo.jsonValue(), cls: await page.evaluate(() => window.__cls) };
  await context.close();
  return out;
}

/** F-01: flick through 100+ posts, one per second. */
async function scroll(storageState) {
  const { context, page, cdp } = await slowPhone(storageState);
  let crashed = false;
  page.on('crash', () => (crashed = true));
  await page.goto('/member/feed');
  await page.locator('[role=feed] article').first().waitFor();
  await page.evaluate(() => {
    window.__frames = [];
    let last = performance.now();
    const tick = (now) => {
      window.__frames.push(now - last);
      last = now;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const heap = async () => {
    await cdp.send('HeapProfiler.collectGarbage');
    return page.evaluate(() => performance.memory.usedJSHeapSize);
  };
  // The post filling the screen, and whether its photo has arrived.
  const current = () =>
    page.evaluate(() => {
      const feed = document.querySelector('[role=feed]');
      const box = feed.getBoundingClientRect();
      const mid = box.top + box.height / 2;
      const on = [...feed.querySelectorAll('article')].find((a) => {
        const r = a.getBoundingClientRect();
        return r.top <= mid && r.bottom >= mid;
      });
      const img = on?.querySelector('img[srcset], img[sizes]');
      return {
        index: Number(on?.getAttribute('aria-posinset') ?? 0),
        photo: !!img?.complete && img.naturalWidth > 0,
        articles: feed.querySelectorAll('article').length,
      };
    });
  let heap10 = 0;
  let skipped = 0;
  let late = 0;
  let articles = 0;
  let index = (await current()).index;
  let flicks = 0;
  while (index < POSTS && flicks < POSTS * 2) {
    await cdp.send('Input.synthesizeScrollGesture', {
      x: 180,
      y: 420,
      yDistance: -260,
      speed: 2200,
      gestureSourceType: 'touch',
      preventFling: false,
    });
    flicks++;
    await sleep(700);
    const now = await current();
    if (now.index - index > 1) skipped++;
    if (!now.photo) late++;
    articles = Math.max(articles, now.articles);
    index = now.index;
    if (index === 10) heap10 = await heap();
  }
  const heapEnd = await heap();
  const frames = await page.evaluate(() => window.__frames.slice(5));
  const fps = 1000 / (frames.reduce((a, b) => a + b, 0) / frames.length);
  await context.close();
  return {
    index,
    flicks,
    skipped,
    late,
    crashed,
    articles,
    fps,
    longFrames: frames.filter((f) => f > 50).length,
    heapGrowth: heap10 ? heapEnd / heap10 : NaN,
  };
}

/** A 12 MP photo with real detail, so it compresses like a camera photo and not like a flat colour. */
async function bigPhoto() {
  const small = await sharp({
    create: {
      width: 1000,
      height: 750,
      channels: 3,
      background: '#806040',
      noise: { type: 'gaussian', mean: 128, sigma: 90 },
    },
  })
    .blur(1.2)
    .png()
    .toBuffer();
  return sharp(small).resize(4000, 3000).jpeg({ quality: 92 }).toBuffer();
}

/** F-03: post it on slow 4G; with `drop`, the network goes away mid-upload and comes back. */
async function upload(storageState, photo, drop) {
  const { context, page, cdp } = await slowPhone(storageState);
  let sent = 0;
  let interrupted = false;
  const isUpload = (r) => r.method() === 'POST' && /\/api\/media/.test(r.url());
  page.on('requestfailed', (r) => (interrupted ||= isUpload(r)));
  page.on('requestfinished', async (r) => {
    if (isUpload(r)) sent = Number((await r.allHeaders())['content-length'] ?? 0);
  });
  await page.goto('/member/feed/new');
  await page
    .getByLabel('Choose photo')
    .setInputFiles({ name: 'camera.jpg', mimeType: 'image/jpeg', buffer: photo });
  await page.getByAltText('Preview of your photo').waitFor();
  const caption = `perf ${Math.random().toString(36).slice(2, 8).replace(/\d/g, 'x')}`;
  await page.getByLabel('Caption').fill(caption);
  const uploading = page.waitForRequest(isUpload);
  const tapped = Date.now();
  await page.getByRole('button', { name: 'Post', exact: true }).click();
  let back = tapped;
  if (drop) {
    await uploading;
    await sleep(300);
    setCut(true);
    await cdp.send('Network.emulateNetworkConditions', { ...SLOW_4G, offline: true });
    await sleep(3000);
    setCut(false);
    await cdp.send('Network.emulateNetworkConditions', SLOW_4G);
    back = Date.now();
  }
  const posts = page.getByRole('article').filter({ hasText: caption });
  await posts.first().waitFor({ timeout: 60_000 });
  const ms = Date.now() - back;
  await sleep(1500);
  const { posts: feed } = await (await context.request.get('/api/feed')).json();
  const copies = feed.filter((p) => p.caption === caption).length;
  await context.close();
  return { ms, kb: sent / 1024, copies, interrupted };
}

try {
  const session = await signedIn();
  if (only.includes('open')) {
    const opens = [];
    for (let i = 0; i < 3; i++) opens.push(await coldOpen(session));
    const photoMs = median(opens.map((o) => o.photoMs));
    const cls = median(opens.map((o) => o.cls));
    check('F-02', 'First photo, cold open', seconds(photoMs), '2.5 s', photoMs <= 2500);
    check('F-02', 'Layout shift', cls.toFixed(3), '0.1', cls <= 0.1);
  }
  if (only.includes('scroll')) {
    const s = await scroll(session);
    const reached = `${s.index} in ${s.flicks} flicks`;
    check('F-01', 'Posts reached', reached, `${POSTS}`, s.index >= POSTS && !s.crashed);
    check('F-01', 'Flicks that jumped a post', s.skipped, '0', s.skipped === 0);
    check('F-01', 'Photo missing 0.7 s after landing', s.late, '5', s.late <= 5);
    check('F-01', 'Average fps', s.fps.toFixed(1), '55', s.fps >= 55);
    check('F-01', 'Frames over 50 ms', s.longFrames, '-', true);
    check('F-01', 'Posts in the page, at rest', s.articles, '5', s.articles <= 5);
    const growth = `${s.heapGrowth.toFixed(2)}x`;
    check('F-01', 'Memory, end vs 10 posts', growth, '1.5x', s.heapGrowth <= 1.5);
  }
  if (only.includes('upload')) {
    const photo = await bigPhoto();
    const mb = `${(photo.length / 1024 / 1024).toFixed(1)} MB`;
    const plain = await upload(session, photo, false);
    const cut = await upload(session, photo, true);
    const kb = `${mb} to ${plain.kb.toFixed(0)} KB`;
    check('F-03', 'Upload size', kb, '300 KB', plain.kb > 0 && plain.kb <= 300);
    check('F-03', 'Post tapped to shown', seconds(plain.ms), '10 s', plain.ms <= 10_000);
    check('F-03', 'The drop cut the upload', cut.interrupted, 'true', cut.interrupted);
    // Up to 5 s to resume, plus the upload itself.
    check('F-03', 'Reconnect to shown', seconds(cut.ms), '15 s', cut.ms <= 15_000);
    check('F-03', 'Copies after the drop', cut.copies, '1', cut.copies === 1);
  }
  console.table(results);
} catch (err) {
  console.error('feed-perf: the run failed, ignore any numbers above.\n', err);
  process.exitCode = 2;
} finally {
  await browser.close();
  relay.close();
}
if (!process.exitCode && results.some((r) => !r.ok)) process.exitCode = 1;
