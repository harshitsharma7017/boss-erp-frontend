import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../apiError';
import { backgroundSyncSupported, registerUploadSync, startBackgroundSync } from './backgroundSync';
import { JobStore, type UploadJob } from './idb';
import { runPendingUploads } from './swSync';

const job = (over: Partial<UploadJob> = {}): UploadJob => ({
  clientId: 'c1',
  kind: 'post',
  blob: new Blob(['x'], { type: 'image/webp' }),
  width: 1,
  height: 1,
  caption: 'hi',
  channel: 'general',
  status: 'queued',
  progress: 0,
  attempts: 0,
  createdAt: 1,
  ...over,
});
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** fake-indexeddb does not keep Blobs through its structured clone (real browsers do), so give them back. */
class BlobStore extends JobStore {
  override async get(id: string) {
    const j = await super.get(id);
    return j && { ...j, blob: new Blob(['x'], { type: 'image/webp' }) };
  }
}
let store: JobStore;
beforeEach(async () => {
  store = new BlobStore();
  await store.clear();
});
afterEach(() => vi.unstubAllGlobals());

describe('feature detection', () => {
  it('is a no-op where Background Sync is missing (jsdom, iOS, Firefox)', async () => {
    expect(backgroundSyncSupported()).toBe(false);
    expect(await registerUploadSync()).toBe(false);
    expect(startBackgroundSync(store, () => {})()).toBeUndefined();
  });

  it('registers the boss-uploads tag when supported', async () => {
    const register = vi.fn(async () => {});
    vi.stubGlobal('SyncManager', class {});
    vi.stubGlobal('navigator', {
      ...navigator,
      serviceWorker: { ready: Promise.resolve({ sync: { register } }) },
    });
    expect(await registerUploadSync()).toBe(true);
    expect(register).toHaveBeenCalledWith('boss-uploads');
  });
});

describe('csrf copy', () => {
  it('is stored in the meta store and cleared with the jobs', async () => {
    await store.setCsrf('tok');
    expect(await store.getCsrf()).toBe('tok');
    await store.clear();
    expect(await store.getCsrf()).toBeUndefined();
  });
});

describe('runPendingUploads (service worker)', () => {
  it('does nothing without a stored CSRF token', async () => {
    await store.put(job());
    const fetchFn = vi.fn();
    await runPendingUploads({ store, fetchFn: fetchFn as never });
    expect(fetchFn).not.toHaveBeenCalled();
    expect((await store.all())[0]?.status).toBe('queued');
  });

  it('uploads and creates with the stored token, removes the job and notifies', async () => {
    await store.setCsrf('tok');
    await store.put(job());
    const fetchFn = vi.fn(async (url: string, _init?: RequestInit) =>
      url.endsWith('/media/upload') ? json(201, { media: { id: 'm1' } }) : json(201, { post: {} }),
    );
    const notify = vi.fn();
    await runPendingUploads({ store, fetchFn: fetchFn as never, notify });
    expect(fetchFn).toHaveBeenCalledTimes(2);
    const init = fetchFn.mock.calls[0]![1]!;
    expect((init.headers as Record<string, string>)['X-CSRF-Token']).toBe('tok');
    expect(await store.all()).toEqual([]);
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it('throws on a retryable error so the browser retries, keeping the saved mediaId', async () => {
    await store.setCsrf('tok');
    await store.put(job());
    const fetchFn = vi.fn(async (url: string, _init?: RequestInit) =>
      url.endsWith('/media/upload') ? json(201, { media: { id: 'm1' } }) : json(503, {}),
    );
    await expect(runPendingUploads({ store, fetchFn: fetchFn as never })).rejects.toThrow();
    const [saved] = await store.all();
    expect(saved).toMatchObject({ status: 'queued', mediaId: 'm1', attempts: 1 });
  });

  it('marks a final error failed and does not retry', async () => {
    await store.setCsrf('tok');
    await store.put(job());
    const fetchFn = vi.fn(async () =>
      json(415, { error: { code: 'unsupported_media', message: 'x' } }),
    );
    await runPendingUploads({ store, fetchFn: fetchFn as never });
    expect((await store.all())[0]).toMatchObject({ status: 'failed', error: 'unsupported_media' });
  });

  it('leaves a job for the page on 401 or a CSRF 403', async () => {
    await store.setCsrf('tok');
    await store.put(job());
    const fetchFn = vi.fn(async () => json(403, { error: { code: 'csrf', message: 'x' } }));
    await runPendingUploads({ store, fetchFn: fetchFn as never });
    expect((await store.all())[0]?.status).toBe('uploading');
    expect(new ApiError(403, 'x', 'csrf').code).toBe('csrf');
  });

  it('skips a job whose lock another context holds', async () => {
    await store.setCsrf('tok');
    await store.put(job());
    vi.stubGlobal('navigator', {
      ...navigator,
      locks: {
        request: async (_n: string, _o: unknown, cb: (l: null) => Promise<boolean>) => cb(null),
      },
    });
    const fetchFn = vi.fn();
    await runPendingUploads({ store, fetchFn: fetchFn as never });
    expect(fetchFn).not.toHaveBeenCalled();
  });
});
