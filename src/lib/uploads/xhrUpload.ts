import { API_BASE, ApiError, csrfToken } from '../api';
import type { Kind } from '../media/prepareImage';

interface Body {
  media?: { id?: string };
  error?: { message?: string; code?: string };
}

/** Multipart upload with progress (fetch cannot report upload progress). Resolves to the media id. */
export async function xhrUpload(args: {
  blob: Blob;
  kind: Kind;
  clientId: string;
  /** Defaults to the member endpoint; staff use `/admin/media/upload`. */
  path?: string;
  onProgress: (percent: number) => void;
}): Promise<{ mediaId: string }> {
  const token = await csrfToken();
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE}${args.path ?? '/media/upload'}`);
    xhr.withCredentials = true;
    xhr.setRequestHeader('X-CSRF-Token', token);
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
    const form = new FormData();
    form.append('kind', args.kind);
    form.append('clientId', args.clientId);
    // The file name is generic on purpose: the original name never leaves the device.
    form.append('file', args.blob, args.blob.type === 'image/webp' ? 'photo.webp' : 'photo.jpg');
    xhr.send(form);
  });
}
