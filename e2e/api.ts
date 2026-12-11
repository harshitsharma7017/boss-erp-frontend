import { request, type APIRequestContext } from '@playwright/test';

export const PASSWORD = process.env.SEED_PASSWORD ?? 'BossFitness#2026';

/** An API client that is signed in (cookie jar) and sends the CSRF header on writes. */
export interface ApiClient {
  ctx: APIRequestContext;
  get<T>(path: string): Promise<T>;
  send<T>(method: 'POST' | 'PUT' | 'DELETE', path: string, data?: object): Promise<T>;
  dispose(): Promise<void>;
}

export async function apiLogin(baseURL: string, email: string): Promise<ApiClient> {
  const ctx = await request.newContext({ baseURL });
  const { csrfToken } = (await (await ctx.get('/api/auth/csrf')).json()) as { csrfToken: string };
  const login = await ctx.post('/api/auth/login', {
    headers: { 'X-CSRF-Token': csrfToken },
    data: { email, password: PASSWORD },
  });
  if (!login.ok()) throw new Error(`login failed for ${email}: ${login.status()}`);
  const token = async () => {
    const jar = await ctx.storageState();
    return jar.cookies.find((c) => c.name === 'csrf')?.value ?? csrfToken;
  };
  return {
    ctx,
    async get<T>(path: string) {
      const res = await ctx.get(`/api${path}`);
      if (!res.ok()) throw new Error(`GET ${path}: ${res.status()}`);
      return (await res.json()) as T;
    },
    async send<T>(method: 'POST' | 'PUT' | 'DELETE', path: string, data?: object) {
      const res = await ctx.fetch(`/api${path}`, {
        method,
        headers: { 'X-CSRF-Token': await token() },
        ...(data ? { data } : {}),
      });
      if (!res.ok()) throw new Error(`${method} ${path}: ${res.status()} ${await res.text()}`);
      return (await res.json()) as T;
    },
    dispose: () => ctx.dispose(),
  };
}

/** Today in Asia/Kolkata, "YYYY-MM-DD". */
export const todayIst = (now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);

/** Minutes since midnight in Asia/Kolkata. */
export const istMinutes = (now = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  return get('hour') * 60 + get('minute');
};

interface WeekEntry {
  trainerId: string;
  date: string;
  shiftCode: string;
  segments: { start: string; end: string }[];
  note: string | null;
}
export interface Week {
  trainers: { trainerId: string; firstName: string }[];
  entries: WeekEntry[];
}

export const trainerId = (week: Week, name: string) =>
  week.trainers.find((t) => t.firstName === name)!.trainerId;

/** Puts a roster entry back exactly as it was. */
export function restoreEntry(owner: ApiClient, e: WeekEntry) {
  return owner.send('PUT', '/roster/entries', {
    trainerId: e.trainerId,
    date: e.date,
    shiftCode: e.shiftCode,
    note: e.note,
    ...(e.shiftCode === 'CUSTOM' ? { segments: e.segments } : {}),
  });
}

/** The seeded Gym Buddy profile for Aarav and Kabir (same slot, goal and level: a 100% match). */
const SEED_PAIR_PROFILE = {
  goal: 'muscle_gain',
  usualSlot: '18:30',
  workoutType: 'weights',
  level: 'intermediate',
  womenOnly: false,
  consent: true,
};

/**
 * Puts Aarav and Kabir back to the seeded state through the member API: opting out cancels every
 * invite and ends every match between them (and clears skips) and cancels their sessions; blocks
 * are removed through the block list; opting in recreates the profile. This is the reset hook.
 */
export async function resetBuddyPair(baseURL: string) {
  for (const [email, bio] of [
    ['aarav@boss.local', 'Push pull legs, always up for a spot.'],
    ['kabir@boss.local', 'Powerlifting basics.'],
  ] as const) {
    const api = await apiLogin(baseURL, email);
    try {
      const { blocks } = await api.get<{ blocks: { user: { id: string } }[] }>('/blocks');
      for (const b of blocks) {
        await api.ctx.fetch(`/api/blocks/${b.user.id}`, {
          method: 'DELETE',
          headers: { 'X-CSRF-Token': await csrfOf(api) },
        });
      }
      await api.ctx.fetch('/api/buddy/profile', {
        method: 'DELETE',
        headers: { 'X-CSRF-Token': await csrfOf(api) },
      });
      await api.send('PUT', '/buddy/profile', { ...SEED_PAIR_PROFILE, bio });
    } finally {
      await api.dispose();
    }
  }
}

async function csrfOf(api: ApiClient): Promise<string> {
  const jar = await api.ctx.storageState();
  return jar.cookies.find((c) => c.name === 'csrf')?.value ?? '';
}
