import { describe, expect, it, vi } from 'vitest';
import {
  ENCODE_LADDER,
  PrepareError,
  TARGET_BYTES,
  encodeWithinLimit,
  planCrop,
  planSize,
  prepareImage,
  type Backend,
} from './prepareImage';

const sized = <T extends Blob>(b: T, size: number): T =>
  Object.defineProperty(b, 'size', { value: size }) as T;

const file = (type: string, size = 1000, name = 'photo.jpg') =>
  sized(new File(['x'], name, { type }), size);

function backend(
  w: number,
  h: number,
  sizes: Record<number, number>,
): Backend & { renders: unknown[] } {
  const renders: unknown[] = [];
  return {
    renders,
    decode: async () => ({
      width: w,
      height: h,
      close: vi.fn(),
      render: async (crop, outW, outH, q) => {
        renders.push({ crop, outW, outH, q });
        const bytes = sizes[Math.round(q * 100)] ?? 1;
        return sized(new Blob(['x'], { type: 'image/webp' }), bytes);
      },
    }),
  };
}

describe('planSize / planCrop', () => {
  it('fits the long side to 1080 and never upscales', () => {
    expect(planSize(4000, 3000, 1080)).toEqual({ width: 1080, height: 810 });
    expect(planSize(500, 400, 1080)).toEqual({ width: 500, height: 400 });
  });

  it('crops posts to the chosen aspect from the centre', () => {
    expect(planCrop(4000, 3000, 'square', 'post')).toEqual({
      left: 500,
      top: 0,
      width: 3000,
      height: 3000,
    });
    const four5 = planCrop(3000, 3000, 'portrait', 'post');
    expect(four5.width / four5.height).toBeCloseTo(0.8, 2);
    expect(four5.top).toBe(0);
  });

  it('clamps Original to 4:5..1.91:1 for posts and 9:16..1.91:1 for stories', () => {
    const wide = planCrop(4000, 1000, 'original', 'post');
    expect(wide.width / wide.height).toBeLessThanOrEqual(1.91);
    const tall = planCrop(1000, 3000, 'original', 'post');
    expect(tall.width / tall.height).toBeGreaterThanOrEqual(0.79);
    expect(planCrop(1080, 1920, 'original', 'story')).toEqual({
      left: 0,
      top: 0,
      width: 1080,
      height: 1920,
    });
    // stories ignore the post presets
    expect(planCrop(1080, 1920, 'square', 'story').height).toBe(1920);
  });

  it('meal photos keep portrait plates (9:16 up to 1.91:1) and ignore the aspect choice', () => {
    expect(planCrop(1080, 1920, 'original', 'meal')).toEqual({
      left: 0,
      top: 0,
      width: 1080,
      height: 1920,
    });
    expect(planCrop(1080, 1920, 'square', 'meal').height).toBe(1920);
    // Wider than 1.91:1 is cropped from the sides.
    expect(planCrop(4000, 1000, 'original', 'meal').width).toBe(1910);
  });
});

describe('encodeWithinLimit', () => {
  it('stops at the first rung that fits', async () => {
    const enc = vi.fn(async (_s: number, q: number) => ({
      blob: sized(new Blob(['x']), q >= 0.75 ? TARGET_BYTES + 1 : TARGET_BYTES),
      width: 1,
      height: 1,
    }));
    const out = await encodeWithinLimit(enc);
    expect(enc).toHaveBeenCalledTimes(2);
    expect(out.blob.size).toBe(TARGET_BYTES);
    expect(ENCODE_LADDER.map((s) => [s.side, s.quality])).toEqual([
      [1080, 0.75],
      [1080, 0.6],
      [960, 0.6],
    ]);
  });

  it('returns the last attempt when nothing fits', async () => {
    const enc = vi.fn(async () => ({
      blob: sized(new Blob(['x']), TARGET_BYTES * 2),
      width: 1,
      height: 1,
    }));
    await encodeWithinLimit(enc);
    expect(enc).toHaveBeenCalledTimes(3);
  });
});

describe('prepareImage', () => {
  it('produces a blob of at most 300 KB inside 1080 px', async () => {
    const b = backend(4000, 3000, { 75: 450_000, 60: 200_000 });
    const out = await prepareImage(file('image/jpeg'), { aspect: 'original', kind: 'post' }, b);
    expect(out.blob.size).toBeLessThanOrEqual(TARGET_BYTES);
    expect(Math.max(out.width, out.height)).toBeLessThanOrEqual(1080);
    expect(b.renders).toHaveLength(2);
  });

  it('rejects video and audio by type, and oversized input', async () => {
    const b = backend(100, 100, {});
    await expect(
      prepareImage(file('video/mp4', 10, 'clip.mp4'), { aspect: 'original', kind: 'post' }, b),
    ).rejects.toMatchObject({ code: 'not_photo' });
    await expect(
      prepareImage(file('audio/mpeg'), { aspect: 'original', kind: 'post' }, b),
    ).rejects.toMatchObject({ code: 'not_photo' });
    await expect(
      prepareImage(file('image/jpeg', 50 * 1024 * 1024), { aspect: 'original', kind: 'post' }, b),
    ).rejects.toMatchObject({ code: 'too_large' });
  });

  it('classifies undecodable files: HEIC, a video renamed .jpg, a damaged jpeg', async () => {
    const failing: Backend = { decode: async () => Promise.reject(new Error('nope')) };
    const run = (f: File) =>
      prepareImage(f, { aspect: 'original', kind: 'post' }, failing).catch((e) => e);
    expect(await run(file('image/heic', 100, 'IMG.HEIC'))).toMatchObject({ code: 'heic' });
    expect(await run(file('', 100, 'IMG_1.heic'))).toMatchObject({ code: 'heic' });
    expect(await run(file('image/gif', 100, 'a.gif'))).toBeInstanceOf(PrepareError);
    expect(await run(file('image/jpeg', 100, 'bad.jpg'))).toMatchObject({ code: 'corrupt' });
    expect(await run(file('application/pdf', 100, 'a.pdf'))).toMatchObject({ code: 'not_photo' });
  });

  it('decodes big inputs at a reduced size to spare memory', async () => {
    const decode = vi.fn(backend(1000, 1000, { 75: 1 }).decode);
    await prepareImage(
      file('image/jpeg', 6 * 1024 * 1024),
      { aspect: 'original', kind: 'post' },
      { decode },
    );
    expect(decode).toHaveBeenCalledWith(expect.anything(), true);
    decode.mockClear();
    await prepareImage(
      file('image/jpeg', 500_000),
      { aspect: 'original', kind: 'post' },
      { decode },
    );
    expect(decode).toHaveBeenCalledWith(expect.anything(), false);
  });
});
