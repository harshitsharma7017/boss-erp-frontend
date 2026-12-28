import { API_BASE, ApiError, CREDENTIALS, authHeaders } from '../api';
import type { Kind } from '../media/prepareImage';
import { uploadForm } from './runJob';

interface Body {
  media?: { id?: string };
  error?: { message?: string; code?: string };
}

/** Multipart upload with progress (fetch cannot report upload progress). Resolves to the media id. */
export async function xhrUpload(args: {
  blob: Blob;
  kind: Kind | 'event';
  clientId: string;
  /** Defaults to the member endpoint; staff use `/admin/media/upload`. */
  path?: string;
  onProgress: (percent: number) => void;
}): Promise<{ mediaId: string }> {
  const auth = await authHeaders('POST');
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE}${args.path ?? '/media/upload'}`);
    xhr.withCredentials = CREDENTIALS === 'include';
    for (const [k, v] of Object.entries(auth)) xhr.setRequestHeader(k, v);
    xhr.setRequestHeader('Accept', 'application/json');
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) args.onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onerror = () => reject(new ApiError(0, 'Network error', 'network'));
    xhr.ontimeout = () => reject(new ApiError(0, 'Network timeout', 'network'));
    xhr.onload = () => {
      let body: Body | null;
      try {
        body = JSON.parse(xhr.responseText) as Body;
      } catch {
        body = null;
      }
      if (xhr.status >= 200 && xhr.status < 300 && body?.media?.id) {
        resolve({ mediaId: body.media.id });
        return;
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
    const form = uploadForm(args);
    xhr.send(form);
  });
}
