import { decode } from 'blurhash';

const cache = new Map<string, string | undefined>();

/** A tiny PNG data URL for a blurhash, drawn on a 32 px canvas. Memoised. Undefined when canvas is unavailable. */
export function blurhashToDataUrl(hash: string, size = 32): string | undefined {
  if (cache.has(hash)) return cache.get(hash);
  let url: string | undefined;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const pixels = decode(hash, size, size);
      const img = ctx.createImageData(size, size);
      img.data.set(pixels);
      ctx.putImageData(img, 0, 0);
      url = canvas.toDataURL();
    }
  } catch {
    url = undefined; // a bad hash only loses the placeholder
  }
  cache.set(hash, url);
  return url;
}
