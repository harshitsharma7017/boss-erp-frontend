import type { MealResponse, MealSlot } from '@contract';
import { API_BASE, ApiError, CREDENTIALS, authHeaders } from '../../../lib/api';
import { withMediaToken } from '../../../lib/nativeSession';

export interface MealPhotoArgs {
  blob: Blob;
  clientId: string;
  date: string;
  slot: MealSlot;
  customLabel?: string | undefined;
}

/** Upload (35 s) plus the estimate (up to 21 s on the server). */
export const MEAL_UPLOAD_TIMEOUT_MS = 35_000;

/**
 * POST /diet/analyze as multipart with upload progress (fetch cannot report it). The member waits for
 * the estimate, so this does not use the Background Sync upload queue. `signal` aborts the request.
 */
export async function postMealPhoto(
  args: MealPhotoArgs,
  onProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<MealResponse> {
  const auth = await authHeaders('POST');
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE}/diet/analyze`);
    xhr.withCredentials = CREDENTIALS === 'include';
    xhr.timeout = MEAL_UPLOAD_TIMEOUT_MS;
    for (const [k, v] of Object.entries(auth)) xhr.setRequestHeader(k, v);
    xhr.setRequestHeader('Accept', 'application/json');
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onerror = () => reject(new ApiError(0, 'Network error', 'network'));
    xhr.ontimeout = () => reject(new ApiError(0, 'Network timeout', 'network'));
    xhr.onabort = () => reject(new DOMException('Aborted', 'AbortError'));
    xhr.onload = () => {
      let body: (Partial<MealResponse> & { error?: { message?: string; code?: string } }) | null;
      try {
        body = JSON.parse(xhr.responseText) as typeof body;
      } catch {
        body = null;
      }
      if (xhr.status >= 200 && xhr.status < 300 && body?.meal) {
        return void withMediaToken(body as MealResponse).then(resolve);
      }
      reject(
        new ApiError(
          xhr.status,
          body?.error?.message ?? xhr.statusText,
          body?.error?.code,
          body?.error,
        ),
      );
    };
    if (signal) {
      if (signal.aborted) return reject(new DOMException('Aborted', 'AbortError'));
      signal.addEventListener('abort', () => xhr.abort(), { once: true });
    }
    const form = new FormData();
    form.append('clientId', args.clientId);
    form.append('date', args.date);
    form.append('slot', args.slot);
    if (args.slot === 'custom' && args.customLabel) form.append('customLabel', args.customLabel);
    form.append('file', args.blob, 'meal.webp');
    xhr.send(form);
  });
}
