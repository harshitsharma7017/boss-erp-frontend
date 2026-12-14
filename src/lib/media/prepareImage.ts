import { IMAGE_UPLOAD_ACCEPT } from '@contract';

// Client-side preparation: decode, crop, shrink to 1080 and re-encode. The canvas drops every bit of
// metadata (EXIF, GPS) before upload. The server re-validates and re-encodes everything anyway.

export const MAX_SIDE = 1080;
export const TARGET_BYTES = 300 * 1024;
/** Phone photos are bigger than the 8 MiB upload cap before shrinking; this only stops absurd inputs. */
export const MAX_INPUT_BYTES = 40 * 1024 * 1024;
/** Above this a file is decoded at a reduced size to spare memory on 2-3 GB phones. */
const BIG_INPUT_BYTES = 2 * 1024 * 1024;
const DECODE_WIDTH = 2000;

export type Aspect = 'original' | 'square' | 'portrait';
export type Kind = 'post' | 'story' | 'meal';

export type PrepareErrorCode = 'not_photo' | 'heic' | 'too_large' | 'corrupt';
export class PrepareError extends Error {
  constructor(public readonly code: PrepareErrorCode) {
    super(code);
    this.name = 'PrepareError';
  }
}

export interface Prepared {
  blob: Blob;
  width: number;
  height: number;
}
export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** width / height limits for "Original" (mirrors the server's centre-crop range; the server enforces it). */
const LIMITS = {
  post: { min: 4 / 5, max: 1.91 },
  story: { min: 9 / 16, max: 1.91 },
  /** Diet photos use the story range, so portrait plates are not cropped. */
  meal: { min: 9 / 16, max: 1.91 },
} as const;

/** The centre crop for the chosen aspect. Stories and meals always use the clamped original. */
export function planCrop(w: number, h: number, aspect: Aspect, kind: Kind): Rect {
  const ratio = kind !== 'post' || aspect === 'original' ? null : aspect === 'square' ? 1 : 4 / 5;
  let min: number = LIMITS[kind].min;
  let max: number = LIMITS[kind].max;
  if (ratio !== null) {
    min = ratio;
    max = ratio;
  }
  const r = w / h;
  if (r > max) {
    const width = Math.max(1, Math.floor(h * max));
    return { left: Math.floor((w - width) / 2), top: 0, width, height: h };
  }
  if (r < min) {
    const height = Math.max(1, Math.floor(w / min));
    return { left: 0, top: Math.floor((h - height) / 2), width: w, height };
  }
  return { left: 0, top: 0, width: w, height: h };
}

/** Largest size with the long side at most `maxSide`. Never upscales. */
export function planSize(w: number, h: number, maxSide: number) {
  const long = Math.max(w, h);
  if (long <= maxSide) return { width: w, height: h };
  const f = maxSide / long;
  return { width: Math.max(1, Math.round(w * f)), height: Math.max(1, Math.round(h * f)) };
}

/** Quality steps per size: 1080 at 0.75 then 0.6, then 960 at 0.6. */
export const ENCODE_LADDER: readonly { side: number; quality: number }[] = [
  { side: MAX_SIDE, quality: 0.75 },
  { side: MAX_SIDE, quality: 0.6 },
  { side: 960, quality: 0.6 },
];

/** Walks the ladder until the file is at most 300 KB; returns the last attempt if none fits. */
export async function encodeWithinLimit(
  encode: (side: number, quality: number) => Promise<Prepared>,
): Promise<Prepared> {
  let last: Prepared | undefined;
  for (const step of ENCODE_LADDER) {
    last = await encode(step.side, step.quality);
    if (last.blob.size <= TARGET_BYTES) return last;
  }
  return last!;
}

export interface Decoded {
  width: number;
  height: number;
  /** Draws the crop scaled to outW x outH and encodes it. Prefers WebP, falls back to JPEG. */
  render(crop: Rect, outW: number, outH: number, quality: number): Promise<Blob>;
  close(): void;
}
export interface Backend {
  decode(file: File, reduced: boolean): Promise<Decoded>;
}

/** Real browser backend: createImageBitmap + canvas. */
export const browserBackend: Backend = {
  async decode(file, reduced) {
    const bitmap = await createImageBitmap(file, {
      imageOrientation: 'from-image',
      ...(reduced ? { resizeWidth: DECODE_WIDTH, resizeQuality: 'high' as const } : {}),
    });
    return {
      width: bitmap.width,
      height: bitmap.height,
      close: () => bitmap.close(),
      async render(crop, outW, outH, quality) {
        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new PrepareError('corrupt');
        ctx.drawImage(bitmap, crop.left, crop.top, crop.width, crop.height, 0, 0, outW, outH);
        const toBlob = (type: string, q: number) =>
          new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, q));
        const webp = await toBlob('image/webp', quality);
        // Older Safari cannot encode WebP and quietly returns PNG: use JPEG then.
        if (webp && webp.type === 'image/webp') return webp;
        const jpeg = await toBlob('image/jpeg', Math.min(quality + 0.05, 0.85));
        if (!jpeg) throw new PrepareError('corrupt');
        return jpeg;
      },
    };
  },
};

const accepted = (type: string) => (IMAGE_UPLOAD_ACCEPT as readonly string[]).includes(type);
const isHeic = (file: File) => /hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name);

export async function prepareImage(
  file: File,
  opts: { aspect: Aspect; kind: Kind },
  backend: Backend = browserBackend,
): Promise<Prepared> {
  if (file.size > MAX_INPUT_BYTES) throw new PrepareError('too_large');
  if (file.type.startsWith('video/') || file.type.startsWith('audio/')) {
    throw new PrepareError('not_photo');
  }
  let decoded: Decoded;
  try {
    decoded = await backend.decode(file, file.size > BIG_INPUT_BYTES);
  } catch {
    // Not decodable here: a HEIC the browser cannot read, or something that is not a photo.
    throw new PrepareError(isHeic(file) ? 'heic' : accepted(file.type) ? 'corrupt' : 'not_photo');
  }
  try {
    const crop = planCrop(decoded.width, decoded.height, opts.aspect, opts.kind);
    return await encodeWithinLimit(async (side, quality) => {
      const { width, height } = planSize(crop.width, crop.height, side);
      return { blob: await decoded.render(crop, width, height, quality), width, height };
    });
  } finally {
    decoded.close();
  }
}
