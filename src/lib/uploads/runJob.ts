import { ApiError } from '../apiError';
import type { UploadJob } from './idb';

export const SYNC_TAG = 'boss-uploads';
export const MAX_ATTEMPTS = 8;

/** Errors worth retrying: no network, rate limit or busy server, and 5xx. Other 4xx are final. */
export function isRetryable(err: unknown): boolean {
  if (!(err instanceof ApiError)) return true;
  return err.status === 0 || err.status === 429 || err.status === 503 || err.status >= 500;
}

/** The queue's steps behind two callbacks, so the page (XHR with progress) and the service worker (fetch) share them. */
export interface RunDeps {
  /** Uploads the photo and resolves to its media id. */
  upload: (job: UploadJob) => Promise<{ mediaId: string }>;
  /** Creates the post or story. */
  create: (job: UploadJob) => Promise<void>;
  /** Called after each step with what changed, so the caller can save it. */
  onPatch: (patch: Partial<UploadJob>) => void | Promise<void>;
}

/**
 * Runs the remaining steps of a job: upload (skipped when a mediaId is kept), then create. Both are
 * idempotent on clientId on the server. Resolves to the final patch; any error is thrown.
 */
export async function runJobSteps(job: UploadJob, deps: RunDeps): Promise<Partial<UploadJob>> {
  let cur = { ...job };
  const apply = async (patch: Partial<UploadJob>) => {
    cur = { ...cur, ...patch };
    await deps.onPatch(patch);
  };
  if (!cur.mediaId) {
    await apply({ status: 'uploading', progress: 0 });
    const { mediaId } = await deps.upload(cur);
    await apply({ mediaId, progress: 100 });
  }
  await apply({ status: 'creating' });
  await deps.create(cur);
  return { status: 'done', progress: 100 };
}

/** Where and with what body a finished upload becomes a post or a story. */
export function createRequest(job: UploadJob): { path: string; body: Record<string, unknown> } {
  return job.kind === 'post'
    ? {
        path: '/posts',
        body: {
          clientId: job.clientId,
          mediaId: job.mediaId,
          caption: job.caption,
          channel: job.channel,
        },
      }
    : {
        path: '/stories',
        body: { clientId: job.clientId, mediaId: job.mediaId, caption: job.caption },
      };
}

/** Multipart body for the media upload. The file name is generic: the original never leaves the device. */
export function uploadForm(args: { blob: Blob; kind: string; clientId: string }): FormData {
  const form = new FormData();
  form.append('kind', args.kind);
  form.append('clientId', args.clientId);
  form.append('file', args.blob, args.blob.type === 'image/webp' ? 'photo.webp' : 'photo.jpg');
  return form;
}

/**
 * Runs `fn` under the Web Lock for this job, so the page and the service worker never run one job
 * at the same time. Resolves to false when another context holds it. Without Web Locks it just runs.
 */
export async function withJobLock(clientId: string, fn: () => Promise<void>): Promise<boolean> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks;
  if (!locks) {
    await fn();
    return true;
  }
  return locks.request(`upload:${clientId}`, { ifAvailable: true }, async (lock) => {
    if (!lock) return false;
    await fn();
    return true;
  });
}
