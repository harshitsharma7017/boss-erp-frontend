import type { AuthSession } from '@contract';
import { API_BASE, ApiError, csrfToken } from './api';

/** PUT the prepared photo as multipart with progress (fetch cannot report upload progress). */
export async function putAvatar(
  blob: Blob,
  onProgress: (percent: number) => void,
): Promise<AuthSession> {
  const token = await csrfToken();
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', `${API_BASE}/users/me/avatar`);
    xhr.withCredentials = true;
    xhr.setRequestHeader('X-CSRF-Token', token);
    xhr.setRequestHeader('Accept', 'application/json');
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onerror = () => reject(new ApiError(0, 'Network error', 'network'));
    xhr.ontimeout = () => reject(new ApiError(0, 'Network timeout', 'network'));
    xhr.onload = () => {
      let body: (AuthSession & { error?: { message?: string; code?: string } }) | null;
      try {
        body = JSON.parse(xhr.responseText) as typeof body;
      } catch {
        body = null;
      }
      if (xhr.status >= 200 && xhr.status < 300 && body?.user) return resolve(body);
      reject(
        new ApiError(
          xhr.status,
          body?.error?.message ?? xhr.statusText,
          body?.error?.code,
          body?.error,
        ),
      );
    };
    const form = new FormData();
    form.append('file', blob, 'avatar.webp');
    xhr.send(form);
  });
}
