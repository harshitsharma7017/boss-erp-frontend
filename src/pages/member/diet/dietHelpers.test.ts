import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../../lib/api';
import { dietErrorKey, dietErrorRetryable } from './dietErrors';
import { postMealPhoto } from './dietUpload';
import { defaultSlot } from './slotDefault';

const at = (h: number) => new Date(2026, 11, 14, h, 30);

describe('defaultSlot', () => {
  it('follows the device hour: 04-10 breakfast, 11-15 lunch, 16-18 other, 19-03 dinner', () => {
    expect([3, 4, 10].map((h) => defaultSlot(at(h)))).toEqual(['dinner', 'breakfast', 'breakfast']);
    expect([11, 15].map((h) => defaultSlot(at(h)))).toEqual(['lunch', 'lunch']);
    expect([16, 18].map((h) => defaultSlot(at(h)))).toEqual(['custom', 'custom']);
    expect([19, 23, 0].map((h) => defaultSlot(at(h)))).toEqual(['dinner', 'dinner', 'dinner']);
  });
});

describe('dietErrorKey', () => {
  it('maps every API code to its own message, and anything else to generic', () => {
    for (const code of [
      'not_food',
      'unreadable',
      'diet_ai_unavailable',
      'diet_ai_not_eligible',
      'diet_consent_required',
      'diet_ai_daily_limit',
      'diet_ai_busy',
      'ai_timeout',
      'ai_failed',
      'date_not_allowed',
      'meal_locked',
      'meal_not_found',
      'unsupported_image',
      'file_too_large',
      'image_too_small',
      'image_too_large',
      'rate_limited',
    ]) {
      expect(dietErrorKey(new ApiError(400, 'x', code))).toBe(`diet.errors.${code}`);
    }
    expect(dietErrorKey(new ApiError(500, 'x', 'internal'))).toBe('diet.errors.generic');
    expect(dietErrorKey(new ApiError(0, 'x', 'network'))).toBe('diet.errors.network');
    expect(dietErrorKey(new TypeError('Failed to fetch'))).toBe('diet.errors.network');
    expect(dietErrorKey(new Error('boom'))).toBe('diet.errors.generic');
  });

  it('retries only what a retry can fix', () => {
    expect(dietErrorRetryable(new ApiError(504, 'x', 'ai_timeout'))).toBe(true);
    expect(dietErrorRetryable(new ApiError(0, 'x', 'network'))).toBe(true);
    expect(dietErrorRetryable(new ApiError(422, 'x', 'not_food'))).toBe(false);
    expect(dietErrorRetryable(new ApiError(429, 'x', 'diet_ai_daily_limit'))).toBe(false);
  });
});

class FakeXhr {
  static last: FakeXhr;
  status = 0;
  statusText = '';
  responseText = '';
  timeout = 0;
  withCredentials = false;
  headers: Record<string, string> = {};
  upload: { onprogress: ((e: unknown) => void) | null } = { onprogress: null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  ontimeout: (() => void) | null = null;
  onabort: (() => void) | null = null;
  method = '';
  url = '';
  body: FormData | null = null;
  constructor() {
    FakeXhr.last = this;
  }
  open(m: string, u: string) {
    this.method = m;
    this.url = u;
  }
  setRequestHeader(k: string, v: string) {
    this.headers[k] = v;
  }
  send(b: FormData) {
    this.body = b;
  }
  abort() {
    this.onabort?.();
  }
  reply(status: number, body: unknown) {
    this.status = status;
    this.responseText = JSON.stringify(body);
    this.onload?.();
  }
}

describe('postMealPhoto', () => {
  afterEach(() => vi.unstubAllGlobals());
  const stub = () => {
    FakeXhr.last = undefined as unknown as FakeXhr; // each test waits for its own request
    vi.stubGlobal('XMLHttpRequest', FakeXhr);
    document.cookie = 'csrf=tok123';
  };
  const args = {
    blob: new Blob(['x'], { type: 'image/webp' }),
    clientId: '7b0c4c1e-5a59-4f4e-9b38-0d6f0a6f2c11',
    date: '2026-12-14',
    slot: 'lunch' as const,
  };

  it('posts multipart with the CSRF header, a 35 s timeout and progress, and sends no custom label for a fixed slot', async () => {
    stub();
    const progress = vi.fn();
    const p = postMealPhoto({ ...args, customLabel: 'ignored' }, progress);
    await vi.waitFor(() => expect(FakeXhr.last?.body).toBeInstanceOf(FormData));
    const x = FakeXhr.last;
    expect([x.method, x.url]).toEqual(['POST', '/api/diet/analyze']);
    expect(x.headers['X-CSRF-Token']).toBe('tok123');
    expect(x.timeout).toBe(35_000);
    expect(x.withCredentials).toBe(true);
    expect(x.body!.get('clientId')).toBe(args.clientId);
    expect(x.body!.get('slot')).toBe('lunch');
    expect(x.body!.get('date')).toBe('2026-12-14');
    expect(x.body!.get('customLabel')).toBeNull();
    expect(x.body!.get('file')).toBeInstanceOf(Blob);
    x.upload.onprogress?.({ lengthComputable: true, loaded: 45, total: 100 });
    expect(progress).toHaveBeenCalledWith(45);
    x.reply(201, { meal: { id: 'm1' } });
    await expect(p).resolves.toEqual({ meal: { id: 'm1' } });
  });

  it('sends the custom label for an Other meal', async () => {
    stub();
    const p = postMealPhoto({ ...args, slot: 'custom', customLabel: 'Shake' }, () => {});
    await vi.waitFor(() => expect(FakeXhr.last?.body).toBeInstanceOf(FormData));
    expect(FakeXhr.last.body!.get('customLabel')).toBe('Shake');
    FakeXhr.last.reply(201, { meal: { id: 'm1' } });
    await p;
  });

  it('rejects with the API error code, and aborts through the signal', async () => {
    stub();
    const p = postMealPhoto(args, () => {});
    await vi.waitFor(() => expect(FakeXhr.last?.body).toBeInstanceOf(FormData));
    FakeXhr.last.reply(422, { error: { code: 'not_food', message: 'No food' } });
    await expect(p).rejects.toMatchObject({ status: 422, code: 'not_food' });

    const ctrl = new AbortController();
    FakeXhr.last = undefined as unknown as FakeXhr;
    const q = postMealPhoto(args, () => {}, ctrl.signal);
    await vi.waitFor(() => expect(FakeXhr.last?.body).toBeInstanceOf(FormData));
    ctrl.abort();
    await expect(q).rejects.toMatchObject({ name: 'AbortError' });
  });
});
