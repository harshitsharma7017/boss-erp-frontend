import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api';
import { JobStore } from './idb';
import { BACKOFF_MS, DONE_VISIBLE_MS, MAX_ATTEMPTS, UploadQueue } from './uploadQueue';

const input = (clientId = 'c1') => ({
  clientId,
  kind: 'post' as const,
  blob: new Blob(['photo'], { type: 'image/webp' }),
  width: 800,
  height: 1000,
  caption: 'hi',
  channel: 'general',
});

let store: JobStore;
let online = true;
beforeEach(async () => {
  // IndexedDB (fake-indexeddb) needs the real setImmediate; only timers and Date are faked.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  store = new JobStore();
  await store.clear();
  online = true;
});
afterEach(() => vi.useRealTimers());

const make = (over: ConstructorParameters<typeof UploadQueue>[0] = {}) =>
  new UploadQueue({ store, isOnline: () => online, ...over });

const realTick = () => new Promise<void>((r) => setImmediate(r));
/** Lets pending promises and IndexedDB work finish, optionally moving the fake clock first. */
async function tick(ms = 0) {
  await vi.advanceTimersByTimeAsync(ms);
  for (let i = 0; i < 8; i++) {
    await realTick();
    await vi.advanceTimersByTimeAsync(0);
  }
}
const settle = () => tick(0);
const statusOf = (q: UploadQueue, id = 'c1') =>
  q.getSnapshot().find((j) => j.clientId === id)?.status;

describe('UploadQueue', () => {
  it('uploads, creates the post, reports completion and clears the row after 3 s', async () => {
    const upload = vi.fn(async ({ onProgress }: { onProgress: (n: number) => void }) => {
      onProgress(50);
      onProgress(100);
      return { mediaId: 'm1' };
    });
    const create = vi.fn(async () => {});
    const q = make({ upload: upload as never, create });
    const done = vi.fn();
    q.onCompleted(done);
    await q.enqueue(input());
    await settle();
    expect(upload).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ clientId: 'c1', mediaId: 'm1' }));
    expect(statusOf(q)).toBe('done');
    expect(done).toHaveBeenCalledTimes(1);
    expect(await store.all()).toEqual([]);
    await tick(DONE_VISIBLE_MS + 10);
    expect(q.getSnapshot()).toEqual([]);
  });

  it('persists the job in IndexedDB while it waits', async () => {
    const q = make({ upload: () => new Promise(() => {}) });
    await q.enqueue(input());
    await settle();
    const saved = await store.all();
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ clientId: 'c1', caption: 'hi', channel: 'general' });
  });

  it('retries a network error with backoff and finishes', async () => {
    const upload = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(0, 'Network error', 'network'))
      .mockResolvedValue({ mediaId: 'm1' });
    const create = vi.fn(async () => {});
    const q = make({ upload, create });
    await q.enqueue(input());
    await settle();
    expect(upload).toHaveBeenCalledTimes(1);
    expect(statusOf(q)).toBe('queued');
    await tick(BACKOFF_MS[0]! - 100);
    expect(upload).toHaveBeenCalledTimes(1);
    await tick(200);
    expect(upload).toHaveBeenCalledTimes(2);
    expect(create).toHaveBeenCalledTimes(1);
    expect(statusOf(q)).toBe('done');
  });

  it('retries 503 media_busy, 429 and 5xx; backoff grows 2, 5, 15 s', async () => {
    const upload = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(503, 'busy', 'media_busy'))
      .mockRejectedValueOnce(new ApiError(429, 'slow', 'rate_limited'))
      .mockRejectedValueOnce(new ApiError(500, 'oops', 'internal'))
      .mockResolvedValue({ mediaId: 'm1' });
    const q = make({ upload, create: async () => {} });
    await q.enqueue(input());
    await settle();
    await tick(2000);
    expect(upload).toHaveBeenCalledTimes(2);
    await tick(4900);
    expect(upload).toHaveBeenCalledTimes(2);
    await tick(200);
    expect(upload).toHaveBeenCalledTimes(3);
    await tick(15_000);
    expect(upload).toHaveBeenCalledTimes(4);
    expect(statusOf(q)).toBe('done');
  });

  it('does not retry validation errors; shows the reason; Retry re-queues', async () => {
    const upload = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(415, 'x', 'unsupported_image', { reason: 'video' }))
      .mockResolvedValue({ mediaId: 'm1' });
    const q = make({ upload, create: async () => {} });
    await q.enqueue(input());
    await settle();
    await tick(120_000);
    expect(upload).toHaveBeenCalledTimes(1);
    const job = q.getSnapshot()[0]!;
    expect(job).toMatchObject({
      status: 'failed',
      error: 'unsupported_image',
      errorReason: 'video',
    });
    q.retry('c1');
    await settle();
    expect(statusOf(q)).toBe('done');
  });

  it('gives up after 8 attempts', async () => {
    const upload = vi.fn().mockRejectedValue(new ApiError(500, 'x', 'internal'));
    const q = make({ upload });
    await q.enqueue(input());
    await settle();
    await tick(10 * 60_000);
    expect(upload).toHaveBeenCalledTimes(MAX_ATTEMPTS);
    expect(statusOf(q)).toBe('failed');
  });

  it('keeps the mediaId, so a failed create never uploads the file again', async () => {
    const upload = vi.fn().mockResolvedValue({ mediaId: 'm9' });
    const create = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(503, 'x', 'unavailable'))
      .mockResolvedValue(undefined);
    const q = make({ upload, create });
    await q.enqueue(input());
    await settle();
    await tick(2100);
    expect(upload).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledTimes(2);
    expect(create).toHaveBeenLastCalledWith(expect.objectContaining({ mediaId: 'm9' }));
    expect(statusOf(q)).toBe('done');
  });

  it('waits while offline and resumes on the online event', async () => {
    online = false;
    const upload = vi.fn().mockResolvedValue({ mediaId: 'm1' });
    const q = make({ upload, create: async () => {} });
    await q.start();
    await q.enqueue(input());
    await settle();
    expect(statusOf(q)).toBe('waiting_online');
    expect(upload).not.toHaveBeenCalled();
    online = true;
    window.dispatchEvent(new Event('online'));
    await settle();
    expect(statusOf(q)).toBe('done');
    q.stop();
  });

  it('resumes saved jobs when the app starts', async () => {
    await store.put({
      ...input('c7'),
      status: 'uploading',
      progress: 40,
      attempts: 1,
      createdAt: 1,
    });
    const create = vi.fn(async () => {});
    const q = make({ upload: async () => ({ mediaId: 'm7' }), create });
    await q.start();
    await settle();
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ clientId: 'c7', mediaId: 'm7' }));
    q.stop();
  });

  it('sign-out clears the queue and the stored photos', async () => {
    const q = make({ upload: () => new Promise(() => {}) });
    await q.enqueue(input('a'));
    await q.enqueue(input('b'));
    await settle();
    expect((await store.all()).length).toBeGreaterThan(0);
    await q.clear();
    expect(q.getSnapshot()).toEqual([]);
    expect(await store.all()).toEqual([]);
  });

  it('runs one job at a time, in order', async () => {
    const order: string[] = [];
    const q = make({
      upload: async ({ clientId }: { clientId: string }) => {
        order.push(`up:${clientId}`);
        return { mediaId: `m-${clientId}` };
      },
      create: async (job) => void order.push(`create:${job.clientId}`),
    });
    await q.enqueue(input('a'));
    await q.enqueue(input('b'));
    await settle();
    expect(order).toEqual(['up:a', 'create:a', 'up:b', 'create:b']);
  });

  it('asks for a Background Sync on enqueue and when a job waits for the network', async () => {
    const registerSync = vi.fn();
    const q = make({ registerSync, upload: async () => ({ mediaId: 'm' }) });
    await q.enqueue(input('a'));
    await settle();
    expect(registerSync).toHaveBeenCalledTimes(1);
    online = false;
    await q.enqueue(input('b'));
    await settle();
    expect(statusOf(q, 'b')).toBe('waiting_online');
    expect(registerSync.mock.calls.length).toBeGreaterThanOrEqual(3);
  });

  it('leaves a job to the service worker while it holds the Web Lock', async () => {
    vi.stubGlobal('navigator', {
      ...navigator,
      locks: {
        request: async (_n: string, _o: unknown, cb: (l: null) => Promise<boolean>) => cb(null),
      },
    });
    try {
      const upload = vi.fn(async () => ({ mediaId: 'm' }));
      const q = make({ upload });
      await q.enqueue(input('a'));
      await settle();
      expect(upload).not.toHaveBeenCalled();
      expect(statusOf(q, 'a')).toBe('queued');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
