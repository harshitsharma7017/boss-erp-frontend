import type { Kind } from '../media/prepareImage';

export type JobStatus =
  'queued' | 'uploading' | 'processing' | 'creating' | 'done' | 'failed' | 'waiting_online';

export interface UploadJob {
  /** UUID made on the device: idempotency key for the upload and the post or story. */
  clientId: string;
  kind: Kind;
  blob: Blob;
  width: number;
  height: number;
  caption: string;
  /** Channel slug; posts only. */
  channel: string;
  status: JobStatus;
  progress: number;
  attempts: number;
  mediaId?: string;
  /** An ApiError code, a PrepareError code or 'network'; the UI maps it to a message. */
  error?: string;
  errorReason?: string;
  /** Epoch ms before which a retry waits (backoff). */
  nextAttemptAt?: number;
  createdAt: number;
}

const DB_NAME = 'boss-uploads';
const STORE = 'jobs';

/** Small promise wrapper over IndexedDB. Without IndexedDB (private modes) every call quietly does nothing. */
export class JobStore {
  private db?: Promise<IDBDatabase | null>;

  private open(): Promise<IDBDatabase | null> {
    this.db ??= new Promise((resolve) => {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'clientId' });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });
    return this.db;
  }

  private async run<T>(
    mode: IDBTransactionMode,
    fn: (s: IDBObjectStore) => IDBRequest<T>,
  ): Promise<T | undefined> {
    const db = await this.open();
    if (!db) return undefined;
    return new Promise((resolve) => {
      try {
        const req = fn(db.transaction(STORE, mode).objectStore(STORE));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(undefined);
      } catch {
        resolve(undefined);
      }
    });
  }

  async put(job: UploadJob): Promise<void> {
    await this.run('readwrite', (s) => s.put(job));
  }
  async delete(clientId: string): Promise<void> {
    await this.run('readwrite', (s) => s.delete(clientId));
  }
  async all(): Promise<UploadJob[]> {
    return (await this.run('readonly', (s) => s.getAll())) ?? [];
  }
  async clear(): Promise<void> {
    await this.run('readwrite', (s) => s.clear());
  }
}
