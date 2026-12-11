import { api } from '../api';
import { ApiError } from '../apiError';
import type { Kind } from '../media/prepareImage';
import { JobStore, type UploadJob } from './idb';
import { startBackgroundSync, registerUploadSync } from './backgroundSync';
import { MAX_ATTEMPTS, createRequest, isRetryable, runJobSteps, withJobLock } from './runJob';
import { xhrUpload } from './xhrUpload';

export { MAX_ATTEMPTS, isRetryable };

/** Wait before retry n (1-based), in ms: 2, 5, 15, 30, 60 s, then 60 s. */
export const BACKOFF_MS = [2000, 5000, 15_000, 30_000, 60_000];
/** Shown for 3 s after posting, then removed. */
export const DONE_VISIBLE_MS = 3000;

export interface QueueDeps {
  store?: JobStore;
  upload?: typeof xhrUpload;
  create?: (job: UploadJob) => Promise<void>;
  isOnline?: () => boolean;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (id: unknown) => void;
  /** Asks the browser for a Background Sync (no-op where unsupported). */
  registerSync?: () => void;
}

type Listener = () => void;

const defaultCreate = async (job: UploadJob): Promise<void> => {
  const { path, body } = createRequest(job);
  await api(path, { method: 'POST', body });
};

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
  private readonly registerSync: () => void;
  private stopSync?: () => void;
  /** Jobs another context (the service worker) holds the lock for, skipped by this pump round. */
  private skipped = new Set<string>();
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
    this.registerSync = deps.registerSync ?? (() => void registerUploadSync());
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
    this.stopSync = startBackgroundSync(this.store, () => void this.reload());
    this.emit();
    void this.pump();
  }

  /** The service worker ran jobs: take its results from IndexedDB. */
  private async reload(): Promise<void> {
    const saved = new Map((await this.store.all()).map((j) => [j.clientId, j]));
    for (const job of [...this.jobs]) {
      if (this.running && job.status !== 'queued' && job.status !== 'waiting_online') continue;
      const fresh = saved.get(job.clientId);
      if (fresh) {
        if (job.status === 'queued' || job.status === 'waiting_online') {
          Object.assign(job, { ...fresh, blob: job.blob });
        }
      } else if (job.status !== 'done' && job.status !== 'failed') {
        // Gone from storage: the service worker finished it.
        this.update(job, { status: 'done', progress: 100 });
        for (const cb of this.completed) cb(job);
        this.setTimer(() => void this.discard(job.clientId), DONE_VISIBLE_MS);
      }
    }
    this.emit();
    void this.pump();
  }

  stop(): void {
    if (typeof window !== 'undefined') window.removeEventListener('online', this.onOnline);
    if (this.timer !== undefined) this.clearTimer(this.timer);
    this.timer = undefined;
    this.stopSync?.();
    this.stopSync = undefined;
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
    this.registerSync();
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
    if (patch.status === 'waiting_online') this.registerSync();
    this.emit();
    if (job.status !== 'done') void this.store.put({ ...job });
  }

  private async pump(): Promise<void> {
    if (this.running) return;
    this.running = true;
    this.skipped.clear();
    try {
      for (;;) {
        const job = this.jobs.find(
          (j) =>
            j.status === 'queued' &&
            (j.nextAttemptAt ?? 0) <= Date.now() &&
            !this.skipped.has(j.clientId),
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
    // The service worker may be running this job (Background Sync); then it reports back to us.
    const ran = await withJobLock(job.clientId, () => this.execute(job));
    if (!ran) this.skipped.add(job.clientId);
  }

  private async execute(job: UploadJob): Promise<void> {
    try {
      const final = await runJobSteps(job, {
        upload: async (j) =>
          this.upload({
            blob: j.blob,
            kind: j.kind,
            clientId: j.clientId,
            onProgress: (p) => {
              // Cheap in-memory progress; not written to IndexedDB on every tick.
              job.progress = p;
              if (p >= 100) job.status = 'processing';
              this.emit();
            },
          }),
        create: () => this.create(job),
        onPatch: (patch) => this.update(job, patch),
      });
      this.update(job, final);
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
