import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../apiError';
import type { UploadJob } from './idb';
import { createRequest, isRetryable, runJobSteps, withJobLock } from './runJob';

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

describe('runJobSteps', () => {
  it('uploads, then creates with the new mediaId, and reports each step', async () => {
    const patches: Partial<UploadJob>[] = [];
    const create = vi.fn(async () => {});
    const final = await runJobSteps(job(), {
      upload: async () => ({ mediaId: 'm1' }),
      create,
      onPatch: (p) => void patches.push(p),
    });
    expect(patches.map((p) => p.status ?? p.mediaId)).toEqual(['uploading', 'm1', 'creating']);
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ mediaId: 'm1' }));
    expect(final).toEqual({ status: 'done', progress: 100 });
  });

  it('skips the upload when a mediaId is kept', async () => {
    const upload = vi.fn();
    await runJobSteps(job({ mediaId: 'm9' }), {
      upload,
      create: async () => {},
      onPatch: () => {},
    });
    expect(upload).not.toHaveBeenCalled();
  });

  it('throws a failed step and keeps the mediaId already saved', async () => {
    const patches: Partial<UploadJob>[] = [];
    await expect(
      runJobSteps(job(), {
        upload: async () => ({ mediaId: 'm1' }),
        create: async () => {
          throw new ApiError(503, 'busy');
        },
        onPatch: (p) => void patches.push(p),
      }),
    ).rejects.toBeInstanceOf(ApiError);
    expect(patches.some((p) => p.mediaId === 'm1')).toBe(true);
  });
});

describe('helpers', () => {
  it('builds the post and story requests', () => {
    expect(createRequest(job({ mediaId: 'm' })).path).toBe('/posts');
    const story = createRequest(job({ kind: 'story', mediaId: 'm' }));
    expect(story.path).toBe('/stories');
    expect(story.body).not.toHaveProperty('channel');
  });
  it('classifies retryable errors', () => {
    expect(isRetryable(new ApiError(0, 'x'))).toBe(true);
    expect(isRetryable(new ApiError(500, 'x'))).toBe(true);
    expect(isRetryable(new ApiError(415, 'x'))).toBe(false);
  });
});

describe('withJobLock', () => {
  it('runs directly without Web Locks', async () => {
    const fn = vi.fn(async () => {});
    expect(await withJobLock('c1', fn)).toBe(true);
    expect(fn).toHaveBeenCalled();
  });

  it('skips when another context holds the lock, and runs when free', async () => {
    const held = new Set<string>();
    const locks = {
      request: async (name: string, _o: unknown, cb: (l: object | null) => Promise<boolean>) =>
        cb(held.has(name) ? null : {}),
    };
    vi.stubGlobal('navigator', { ...navigator, locks });
    try {
      held.add('upload:c1');
      const fn = vi.fn(async () => {});
      expect(await withJobLock('c1', fn)).toBe(false);
      expect(fn).not.toHaveBeenCalled();
      expect(await withJobLock('c2', fn)).toBe(true);
      expect(fn).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
