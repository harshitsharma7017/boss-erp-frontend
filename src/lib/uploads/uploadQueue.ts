import { ApiError, api } from '../api';
import type { Kind } from '../media/prepareImage';
import { JobStore, type UploadJob } from './idb';
import { xhrUpload } from './xhrUpload';

/** Wait before retry n (1-based), in ms: 2, 5, 15, 30, 60 s, then 60 s. */
export const BACKOFF_MS = [2000, 5000, 15_000, 30_000, 60_000];
export const MAX_ATTEMPTS = 8;
/** Shown for 3 s after posting, then removed. */
export const DONE_VISIBLE_MS = 3000;

export interface QueueDeps {
  store?: JobStore;
  upload?: typeof xhrUpload;
  create?: (job: UploadJob) => Promise<void>;
  isOnline?: () => boolean;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (id: unknown) => void;
}

type Listener = () => void;

const defaultCreate = async (job: UploadJob): Promise<void> => {
  if (job.kind === 'post') {
    await api('/posts', {
      method: 'POST',
      body: {
        clientId: job.clientId,
        mediaId: job.mediaId,
        caption: job.caption,
        channel: job.channel,
      },
    });
  } else {
    await api('/stories', {
      method: 'POST',
      body: { clientId: job.clientId, mediaId: job.mediaId, caption: job.caption },
    });
  }
};

/** Errors worth retrying: no network, rate limit or busy server, and 5xx. Other 4xx are final. */
export function isRetryable(err: unknown): boolean {
  if (!(err instanceof ApiError)) return true;
  return err.status === 0 || err.status === 429 || err.status === 503 || err.status >= 500;
}

/**
 * Sequential photo upload queue backed by IndexedDB. A job uploads the photo (once: its mediaId is
 * kept), then creates the post or story. Both steps are idempotent on clientId on the server.
 */
export class UploadQueue {
  private jobs: UploadJob[] = [];
  private listeners = new Set<Listener>();
  private completed = new Set<(job: UploadJob) => void>();
  private running = false;
  private timer: unknown;
  private started = false;
  private snapshotCache: readonly UploadJob[] = [];
  private readonly store: JobStore;
  private readonly upload: typeof xhrUpload;
  private readonly create: (job: UploadJob) => Promise<void>;
  private readonly isOnline: () => boolean;
  private readonly setTimer: (fn: () => void, ms: number) => unknown;
  private readonly clearTimer: (id: unknown) => void;
  private readonly onOnline = () => {
    for (const j of this.jobs)
      if (j.status === 'waiting_online') this.update(j, { status: 'queued', nextAttemptAt: 0 });
    void this.pump();
  };

  constructor(deps: QueueDeps = {}) {
    this.store = deps.store ?? new JobStore();
    this.upload = deps.upload ?? xhrUpload;
    this.create = deps.create ?? defaultCreate;
    this.isOnline = deps.isOnline ?? (() => navigator.onLine);
    this.setTimer = deps.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
    this.clearTimer =
      deps.clearTimer ?? ((id) => clearTimeout(id as ReturnType<typeof setTimeout>));
  }

  /** Loads saved jobs and resumes; call once when the signed-in app starts. */
  async start(): Promise<void> {
    if (this.started) return;
    this.started = true;
    const saved = await this.store.all();
    const known = new Set(this.jobs.map((j) => j.clientId));
    for (const job of saved) {
      if (known.has(job.clientId)) continue;
      // A job interrupted mid-flight starts that step again; the server deduplicates.
      const status = job.status === 'done' || job.status === 'failed' ? job.status : 'queued';
      this.jobs.push({ ...job, status, progress: 0 });
    }
    if (typeof window !== 'undefined') window.addEventListener('online', this.onOnline);
    this.emit();
    void this.pump();
  }

  stop(): void {
    if (typeof window !== 'undefined') window.removeEventListener('online', this.onOnline);
    if (this.timer !== undefined) this.clearTimer(this.timer);
    this.timer = undefined;
    this.started = false;
  }

  subscribe = (l: Listener) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };
  /** Stable between changes, so it works with useSyncExternalStore. */
  getSnapshot = (): readonly UploadJob[] => this.snapshotCache;
  onCompleted(cb: (job: UploadJob) => void): () => void {
    this.completed.add(cb);
    return () => this.completed.delete(cb);
  }

  async enqueue(input: {
    clientId: string;
    kind: Kind;
    blob: Blob;
    width: number;
    height: number;
    caption: string;
    channel: string;
  }): Promise<void> {
    const job: UploadJob = {
      ...input,
      status: 'queued',
      progress: 0,
      attempts: 0,
      createdAt: Date.now(),
    };
    this.jobs.push(job);
    await this.store.put(job);
    this.emit();
    void this.pump();
  }

  retry(clientId: string): void {
    const job = this.find(clientId);
    if (!job) return;
    this.update(job, {
      status: 'queued',
      attempts: 0,
      progress: 0,
      error: undefined,
      errorReason: undefined,
    });
    void this.pump();
  }

  async discard(clientId: string): Promise<void> {
    this.jobs = this.jobs.filter((j) => j.clientId !== clientId);
    await this.store.delete(clientId);
    this.emit();
  }

  /** Sign-out on a shared phone: forget every queued photo. */
  async clear(): Promise<void> {
    this.stop();
    this.jobs = [];
    await this.store.clear();
    this.emit();
  }

  private find(id: string) {
    return this.jobs.find((j) => j.clientId === id);
  }

  private emit(): void {
    this.snapshotCache = this.jobs.map((j) => ({ ...j }));
    for (const l of this.listeners) l();
  }

  private update(job: UploadJob, patch: Partial<UploadJob>): void {
    Object.assign(job, patch);
    this.emit();
    if (job.status !== 'done') void this.store.put({ ...job });
  }

  private async pump(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      for (;;) {
        const job = this.jobs.find(
          (j) => j.status === 'queued' && (j.nextAttemptAt ?? 0) <= Date.now(),
        );
        if (!job) break;
        await this.runJob(job);
      }
    } finally {
      this.running = false;
    }
  }

  private async runJob(job: UploadJob): Promise<void> {
    if (!this.isOnline()) {
      this.update(job, { status: 'waiting_online' });
      return;
    }
    try {
      if (!job.mediaId) {
        this.update(job, { status: 'uploading', progress: 0 });
        const { mediaId } = await this.upload({
          blob: job.blob,
          kind: job.kind,
          clientId: job.clientId,
          onProgress: (p) => {
            // Cheap in-memory progress; not written to IndexedDB on every tick.
            job.progress = p;
            if (p >= 100) job.status = 'processing';
            this.emit();
          },
        });
        this.update(job, { mediaId, progress: 100 });
      }
      this.update(job, { status: 'creating' });
      await this.create(job);
      this.update(job, { status: 'done', progress: 100 });
      await this.store.delete(job.clientId);
      for (const cb of this.completed) cb(job);
      this.setTimer(() => void this.discard(job.clientId), DONE_VISIBLE_MS);
    } catch (err) {
      this.fail(job, err);
    }
  }

  private fail(job: UploadJob, err: unknown): void {
    const attempts = job.attempts + 1;
    const code = err instanceof ApiError ? (err.code ?? String(err.status)) : 'network';
    const reason = err instanceof ApiError ? err.details?.reason : undefined;
    if (!isRetryable(err) || attempts >= MAX_ATTEMPTS) {
      this.update(job, {
        status: 'failed',
        attempts,
        error: code,
        ...(typeof reason === 'string' ? { errorReason: reason } : {}),
      });
      return;
    }
    if (!this.isOnline()) {
      this.update(job, { status: 'waiting_online', attempts, error: code });
      return;
    }
    const wait = BACKOFF_MS[Math.min(attempts - 1, BACKOFF_MS.length - 1)]!;
    this.update(job, { status: 'queued', attempts, error: code, nextAttemptAt: Date.now() + wait });
    this.timer = this.setTimer(() => void this.pump(), wait);
  }
}

export const uploadQueue = new UploadQueue();
