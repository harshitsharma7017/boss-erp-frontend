import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DietDay, MealResponse } from '@contract';
import en from '../../../i18n/en.json';
import { ApiError } from '../../../lib/apiError';
import { mockFetch } from '../../../test/render';
import { AddMealSheet } from './AddMealSheet';
import { csrf, day, item, lastBody, meal, photo, renderWithClient, TODAY } from './dietFixtures';
import { postMealPhoto } from './dietUpload';

vi.mock('./dietUpload', () => ({ postMealPhoto: vi.fn(), MEAL_UPLOAD_TIMEOUT_MS: 35_000 }));
vi.mock('../../../lib/media/prepareImage', async (orig) => ({
  ...(await orig<typeof import('../../../lib/media/prepareImage')>()),
  prepareImage: vi.fn(async () => ({
    blob: new Blob(['x'], { type: 'image/webp' }),
    width: 800,
    height: 600,
  })),
}));
const post = vi.mocked(postMealPhoto);

const draft = meal({
  id: 'd1',
  slot: 'lunch',
  status: 'draft',
  source: 'ai',
  photo,
  note: 'Check the portion',
  items: [
    item({ name: 'Dal tadka', kcal: 240, confidence: 'low' }),
    item({ name: 'Rice', kcal: 200 }),
  ],
});
const file = () => new File(['jpg'], 'meal.jpg', { type: 'image/jpeg' });
const choose = (user: ReturnType<typeof userEvent.setup>) =>
  user.upload(screen.getByLabelText('Take or choose a photo'), file());

function setup(
  d: DietDay = day(),
  extra: Record<string, () => { status?: number; body: unknown }> = {},
) {
  const onClose = vi.fn();
  const f = mockFetch({
    ...csrf,
    'POST /api/diet/consent': () => ({ body: { ...d.ai, consented: true } }),
    'POST /api/diet/meals': () => ({ status: 201, body: { meal: meal() } }),
    'PUT /api/diet/meals/d1': () => ({ body: { meal: draft } }),
    'DELETE /api/diet/meals/d1': () => ({ body: null }),
    ...extra,
  });
  renderWithClient(<AddMealSheet open day={d} initialSlot={undefined} onClose={onClose} />);
  return { f, onClose };
}

/** Sets the device clock: the sheet preselects the slot from the local hour. */
function atHour(hour: number) {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 14, hour, 30));
}

beforeEach(() => {
  post.mockReset();
  atHour(12); // Lunch, so no test depends on the hour it runs at
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('AddMealSheet: the slot', () => {
  it.each([
    [8, 'Breakfast'],
    [12, 'Lunch'],
    [17, 'Other'],
    [21, 'Dinner'],
  ])('preselects by the device hour (%i:30 is %s)', (hour, slot) => {
    atHour(hour);
    setup();
    expect(screen.getByRole('radio', { name: slot })).toBeChecked();
  });

  it('opened at 17:30 (Other), it shows the name field and a name or another slot unlocks it', async () => {
    atHour(17);
    const user = userEvent.setup();
    setup();
    const photoButton = screen.getByRole('button', { name: 'Take or choose a photo' });
    const byHand = screen.getByRole('button', { name: 'Add by hand' });
    expect(screen.getByLabelText('Meal name')).toBeVisible();
    expect(photoButton).toBeDisabled();
    expect(byHand).toBeDisabled();
    await user.type(screen.getByLabelText('Meal name'), 'Evening snack');
    expect(photoButton).toBeEnabled();
    expect(byHand).toBeEnabled();
    await user.clear(screen.getByLabelText('Meal name'));
    expect(byHand).toBeDisabled();
    await user.click(screen.getByRole('radio', { name: 'Dinner' }));
    expect(photoButton).toBeEnabled();
    expect(byHand).toBeEnabled();
  });

  it('preselects the slot it was opened from', () => {
    const onClose = vi.fn();
    mockFetch({});
    renderWithClient(<AddMealSheet open day={day()} initialSlot="lunch" onClose={onClose} />);
    expect(screen.getByRole('radio', { name: 'Lunch' })).toBeChecked();
  });

  it('needs a label for Other before photo or hand entry', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole('radio', { name: 'Other' }));
    expect(screen.getByRole('button', { name: 'Take or choose a photo' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Add by hand' })).toBeDisabled();
    await user.type(screen.getByLabelText('Meal name'), 'Pre-workout shake');
    expect(screen.getByRole('button', { name: 'Add by hand' })).toBeEnabled();
  });

  it.each([
    [{ mode: 'off' as const, consented: false }, /aren't available right now/],
    [{ eligible: false, reason: 'under_18' as const, consented: false }, /members 18 and over/],
    [{ usedToday: 10 }, /used today's 10 photo estimates/],
  ])('disables Photo with the reason (%o)', (ai, text) => {
    setup(day({ ai: { ...day().ai, ...ai } }));
    const btn = screen.getByRole('button', { name: 'Take or choose a photo' });
    expect(btn).toBeDisabled();
    expect(screen.getByText(text)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Add by hand' })).toBeEnabled();
  });

  it('shows how many estimates are left', () => {
    setup(day({ ai: { ...day().ai, usedToday: 4 } }));
    expect(screen.getByText('6 photo estimates left today')).toBeVisible();
  });
});

describe('AddMealSheet: by hand', () => {
  it('creates the meal with a client id and no totals, then closes', async () => {
    const user = userEvent.setup();
    const { f, onClose } = setup();
    await user.click(screen.getByRole('radio', { name: 'Other' }));
    await user.type(screen.getByLabelText('Meal name'), 'Pre-workout shake');
    await user.click(screen.getByRole('button', { name: 'Add by hand' }));
    const group = screen.getByRole('group', { name: 'Item 1' });
    await user.type(within(group).getByLabelText('Name'), 'Whey');
    await user.type(within(group).getByLabelText('kcal'), '200');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const body = lastBody(f, 'POST', '/api/diet/meals') as Record<string, unknown>;
    expect(body).toMatchObject({ date: TODAY, slot: 'custom', customLabel: 'Pre-workout shake' });
    expect(body.clientId).toMatch(/^[0-9a-f-]{36}$/);
    expect(body).not.toHaveProperty('totals');
    expect(body.items).toEqual([expect.objectContaining({ name: 'Whey', kcal: 200, proteinG: 0 })]);
  });

  it('does not send a label for a fixed slot', async () => {
    const user = userEvent.setup();
    const { f } = setup();
    await user.click(screen.getByRole('radio', { name: 'Dinner' }));
    await user.click(screen.getByRole('button', { name: 'Add by hand' }));
    await user.type(screen.getByLabelText('Name'), 'Khichdi');
    await user.type(screen.getByLabelText('kcal'), '300');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(lastBody(f, 'POST', '/api/diet/meals')).toBeDefined());
    expect(lastBody(f, 'POST', '/api/diet/meals')).not.toHaveProperty('customLabel');
  });

  it('shows a server error and stays open', async () => {
    const user = userEvent.setup();
    const { onClose } = setup(day(), {
      'POST /api/diet/meals': () => ({
        status: 400,
        body: { error: { code: 'date_not_allowed', message: 'x' } },
      }),
    });
    await user.click(screen.getByRole('radio', { name: 'Dinner' }));
    await user.click(screen.getByRole('button', { name: 'Add by hand' }));
    await user.type(screen.getByLabelText('Name'), 'Khichdi');
    await user.type(screen.getByLabelText('kcal'), '300');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(en.diet.errors.date_not_allowed);
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('AddMealSheet: photo', () => {
  it('asks for consent first, then uploads, shows progress and estimating, and reviews', async () => {
    const user = userEvent.setup();
    let progress: (p: number) => void = () => {};
    let finish: (r: MealResponse) => void = () => {};
    post.mockImplementation((_a, onProgress) => {
      progress = onProgress;
      return new Promise<MealResponse>((r) => (finish = r));
    });
    const { f } = setup(day({ ai: { ...day().ai, consented: false } }));
    await user.click(screen.getByRole('radio', { name: 'Lunch' }));
    await choose(user);
    const consent = await screen.findByRole('dialog', { name: 'Photo meal estimates' });
    expect(
      within(consent).getByText(/we send the photo, and nothing else about you/),
    ).toBeVisible();
    expect(post).not.toHaveBeenCalled();
    await user.click(within(consent).getByRole('button', { name: 'Agree and continue' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(lastBody(f, 'POST', '/api/diet/consent')).toEqual({ version: 'diet-ai-v1' });
    const [args] = post.mock.calls[0]!;
    expect(args).toMatchObject({ date: TODAY, slot: 'lunch' });
    expect(args.customLabel).toBeUndefined();

    act(() => progress(45));
    expect(await screen.findByText('Uploading 45%')).toBeVisible();
    expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite');
    act(() => progress(100));
    expect(await screen.findByText('Estimating…')).toBeVisible();
    expect(screen.getByAltText('Your meal photo')).toBeVisible();

    await act(async () => finish({ meal: draft }));
    expect(await screen.findByText(/AI estimate\. Check the items/)).toBeVisible();
    expect(screen.getByText('Check the portion')).toBeVisible();
    expect(screen.getByText('Check this')).toBeVisible();
    expect(screen.getByRole('group', { name: 'Item 1: Dal tadka' })).toBeVisible();
  });

  it('skips the consent sheet when already agreed, and saves the reviewed items with a PUT', async () => {
    const user = userEvent.setup();
    post.mockResolvedValue({ meal: draft });
    const { f, onClose } = setup();
    await user.click(screen.getByRole('radio', { name: 'Lunch' }));
    await choose(user);
    expect(screen.queryByRole('dialog', { name: 'Photo meal estimates' })).toBeNull();
    const group = await screen.findByRole('group', { name: 'Item 1: Dal tadka' });
    const kcal = within(group).getByLabelText('kcal');
    await user.clear(kcal);
    await user.type(kcal, '300');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const body = lastBody(f, 'PUT', '/api/diet/meals/d1') as { items: { kcal: number }[] };
    expect(body).toMatchObject({ date: TODAY, slot: 'lunch' });
    expect(body).not.toHaveProperty('totals');
    expect(body.items.map((i) => i.kcal)).toEqual([300, 200]);
  });

  it('Discard deletes the draft and closes', async () => {
    const user = userEvent.setup();
    post.mockResolvedValue({ meal: draft });
    const { f, onClose } = setup();
    await choose(user);
    await user.click(await screen.findByRole('button', { name: 'Discard' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(f).toHaveBeenCalledWith(
      '/api/diet/meals/d1',
      expect.objectContaining({ method: 'DELETE' }),
    );
  });

  it('sends the Other label with the photo', async () => {
    const user = userEvent.setup();
    post.mockResolvedValue({ meal: draft });
    setup();
    await user.click(screen.getByRole('radio', { name: 'Other' }));
    await user.type(screen.getByLabelText('Meal name'), 'Snack');
    await choose(user);
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0]![0]).toMatchObject({ slot: 'custom', customLabel: 'Snack' });
  });

  it('Not now keeps the photo from being sent', async () => {
    const user = userEvent.setup();
    setup(day({ ai: { ...day().ai, consented: false } }));
    await choose(user);
    await user.click(await screen.findByRole('button', { name: 'Not now' }));
    expect(post).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Add by hand' })).toBeVisible();
  });

  it('Cancel aborts the request and returns to the slot choice', async () => {
    const user = userEvent.setup();
    let signal: AbortSignal | undefined;
    post.mockImplementation((_a, _p, s) => {
      signal = s;
      return new Promise<MealResponse>(() => {});
    });
    setup();
    await choose(user);
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(signal?.aborted).toBe(true);
    expect(await screen.findByRole('radio', { name: 'Dinner' })).toBeVisible();
  });
});

describe('AddMealSheet: errors', () => {
  const RETRYABLE: [number, string][] = [
    [504, 'ai_timeout'],
    [502, 'ai_failed'],
    [503, 'diet_ai_unavailable'],
    [503, 'diet_ai_busy'],
    [429, 'rate_limited'],
    [404, 'meal_not_found'],
    [403, 'meal_locked'],
  ];
  const FINAL: [number, string][] = [
    [422, 'not_food'],
    [422, 'unreadable'],
    [403, 'diet_ai_not_eligible'],
    [409, 'diet_consent_required'],
    [429, 'diet_ai_daily_limit'],
    [400, 'date_not_allowed'],
    [415, 'unsupported_image'],
    [413, 'file_too_large'],
    [422, 'image_too_small'],
    [422, 'image_too_large'],
  ];

  it.each([...RETRYABLE, ...FINAL])('maps %i %s to its message', async (status, code) => {
    const user = userEvent.setup();
    post.mockRejectedValue(new ApiError(status, 'x', code));
    setup();
    await choose(user);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(en.diet.errors[code as keyof typeof en.diet.errors]);
    const retry = screen.queryByRole('button', { name: 'Try again' });
    if (FINAL.some(([, c]) => c === code)) expect(retry).toBeNull();
    else expect(retry).toBeVisible();
    expect(screen.getByRole('button', { name: 'Back' })).toBeVisible();
  });

  it('uses the network message when the connection drops', async () => {
    const user = userEvent.setup();
    post.mockRejectedValue(new ApiError(0, 'Network error', 'network'));
    setup();
    await choose(user);
    expect(await screen.findByRole('alert')).toHaveTextContent(en.diet.errors.network);
  });

  it('Retry reuses the same client id and the same prepared photo', async () => {
    const user = userEvent.setup();
    post.mockRejectedValueOnce(new ApiError(504, 'x', 'ai_timeout'));
    post.mockResolvedValueOnce({ meal: draft });
    setup();
    await choose(user);
    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    await screen.findByRole('group', { name: 'Item 1: Dal tadka' });
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[1]![0].clientId).toBe(post.mock.calls[0]![0].clientId);
    expect(post.mock.calls[1]![0].blob).toBe(post.mock.calls[0]![0].blob);
  });

  it('Back after an error returns to the slot choice', async () => {
    const user = userEvent.setup();
    post.mockRejectedValue(new ApiError(422, 'x', 'not_food'));
    setup();
    await choose(user);
    await user.click(await screen.findByRole('button', { name: 'Back' }));
    expect(screen.getByRole('button', { name: 'Add by hand' })).toBeVisible();
  });
});
