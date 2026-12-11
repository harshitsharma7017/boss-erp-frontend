import { API_BASE } from '../apiBase';
import { ApiError } from '../apiError';
import { JobStore, type UploadJob } from './idb';
import {
  MAX_ATTEMPTS,
  createRequest,
  isRetryable,
  runJobSteps,
  uploadForm,
  withJobLock,
  type RunDeps,
} from './runJob';

async function toError(res: Response): Promise<ApiError> {
  const data = (await res.json().catch(() => null)) as {
    error?: { message?: string; code?: string };
  } | null;
  return new ApiError(
    res.status,
    data?.error?.message ?? res.statusText,
    data?.error?.code,
    data?.error,
  );
}

/** The two network steps with fetch and a stored CSRF token (a service worker cannot read cookies). */
export function fetchDeps(
  csrf: string,
  fetchFn: typeof fetch = fetch,
): Pick<RunDeps, 'upload' | 'create'> {
  const send = async (path: string, init: RequestInit) => {
    let res: Response;
    try {
      res = await fetchFn(`${API_BASE}${path}`, {
        ...init,
        method: 'POST',
        credentials: 'include',
        headers: { Accept: 'application/json', 'X-CSRF-Token': csrf, ...init.headers },
      });
    } catch {
      throw new ApiError(0, 'Network error', 'network');
    }
    if (!res.ok) throw await toError(res);
    return res;
  };
  return {
    upload: async (job) => {
      const res = await send('/media/upload', { body: uploadForm(job) });
      const body = (await res.json().catch(() => null)) as { media?: { id?: string } } | null;
      if (!body?.media?.id) throw new ApiError(500, 'Bad upload response', 'bad_response');
      return { mediaId: body.media.id };
    },
    create: async (job) => {
      const { path, body } = createRequest(job);
      await send(path, {
        body: JSON.stringify(body),
        headers: { 'Content-Type': 'application/json' },
      });
    },
  };
}

/** A session or CSRF problem: only the page can fix it by signing in again. */
const needsPage = (err: unknown) =>
  err instanceof ApiError && (err.status === 401 || (err.status === 403 && err.code === 'csrf'));

/**
 * Background Sync handler body. Runs every pending job under its Web Lock and writes the outcome back
 * to IndexedDB. Throws when a retryable error happened, so the browser retries the sync.
 */
export async function runPendingUploads(
  deps: { store?: JobStore; fetchFn?: typeof fetch; notify?: () => Promise<void> | void } = {},
): Promise<void> {
  const store = deps.store ?? new JobStore();
  const csrf = await store.getCsrf();
  if (!csrf) return; // signed out, or the page never saved a token: leave the jobs to the page
  const steps = fetchDeps(csrf, deps.fetchFn);
  const pending = (await store.all()).filter((j) => j.status !== 'done' && j.status !== 'failed');
  let retry = false;
  let changed = false;

  for (const { clientId } of pending) {
    await withJobLock(clientId, async () => {
      const job = await store.get(clientId); // the page may have finished it meanwhile
      if (!job || job.status === 'done' || job.status === 'failed') return;
      let cur: UploadJob = job;
      try {
        await runJobSteps(job, {
          ...steps,
          onPatch: async (patch) => {
            cur = { ...cur, ...patch };
            await store.put(cur);
          },
        });
        await store.delete(clientId);
        changed = true;
      } catch (err) {
        if (needsPage(err)) return;
        changed = true;
        const attempts = cur.attempts + 1;
        const code = err instanceof ApiError ? (err.code ?? String(err.status)) : 'network';
        if (!isRetryable(err) || attempts >= MAX_ATTEMPTS) {
          await store.put({ ...cur, status: 'failed', attempts, error: code });
        } else {
          retry = true;
          await store.put({ ...cur, status: 'queued', attempts, error: code, progress: 0 });
        }
      }
    });
  }
  if (changed) await deps.notify?.();
  if (retry) throw new Error('upload sync: retry');
}
