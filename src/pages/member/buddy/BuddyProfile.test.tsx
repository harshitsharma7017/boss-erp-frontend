import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asRole, mockFetch, renderApp } from '../../../test/render';
import { PROFILE, me } from '../../../test/buddyFixtures';

afterEach(() => vi.unstubAllGlobals());

const csrf = { 'GET /api/auth/csrf': () => ({ body: { csrfToken: 'x' } }) };
const base = (meBody: object, extra = {}) => ({
  ...asRole('member'),
  ...csrf,
  'GET /api/buddy/me': () => ({ body: meBody }),
  ...extra,
});

describe('M1 BuddyIntro (B-01)', () => {
  it('explains what is shared and needs consent before the form', async () => {
    mockFetch(base(me()));
    const user = userEvent.setup();
    const router = renderApp('/member/buddy');
    expect(await screen.findByRole('heading', { name: 'Train with a buddy' })).toBeInTheDocument();
    expect(
      screen.getByText(/Never your phone number, email, last name or age/),
    ).toBeInTheDocument();
    expect(screen.getByText(/aged 18 and over/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Read the privacy note' })).toHaveAttribute(
      'href',
      '/member/buddy/privacy',
    );
    const cta = screen.getByRole('button', { name: 'Set up my profile' });
    expect(cta).toBeDisabled();
    await user.click(screen.getByRole('checkbox', { name: /I agree to share/ }));
    expect(cta).toBeEnabled();
    await user.click(cta);
    await waitFor(() => expect(router.state.location.pathname).toBe('/member/buddy/profile'));
  });
});

describe('EligibilityNotice (18+)', () => {
  it.each([
    ['age_unknown', 'Ask the front desk to add your date of birth.'],
    ['under_18', 'Gym Buddy is for members aged 18 and over.'],
    ['restricted', /not available on your account/],
  ] as const)('shows the %s reason instead of the intro', async (reason, text) => {
    mockFetch(base(me({ eligibility: { ok: false, reason } })));
    renderApp('/member/buddy');
    expect(await screen.findByText('Gym Buddy is not available yet')).toBeInTheDocument();
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Set up my profile' })).not.toBeInTheDocument();
  });
});

describe('M2 BuddyProfileForm (AC 9)', () => {
  it('shows a live 140 counter, the disabled women-only reason, and creates the profile', async () => {
    const fetchMock = mockFetch(
      base(me({ gender: 'female', womenOnly: { available: false, reason: 'not_verified' } }), {
        'PUT /api/buddy/profile': () => ({ status: 201, body: { profile: PROFILE } }),
      }),
    );
    const user = userEvent.setup();
    const router = renderApp('/member/buddy/profile');
    await screen.findByRole('heading', { name: 'Set up Gym Buddy' });
    expect(screen.getByText('0 of 140')).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Short note/), 'Hello');
    expect(screen.getByText('5 of 140')).toBeInTheDocument();
    const women = screen.getByRole('switch', { name: 'Women-only matching' });
    expect(women).toBeDisabled();
    expect(screen.getByText('Ask the front desk to verify you.')).toBeInTheDocument();
    // No gender field when the record already has one; consent is required when not given on the intro.
    expect(screen.queryByLabelText(/^Gender/)).not.toBeInTheDocument();
    const join = screen.getByRole('button', { name: 'Join Gym Buddy' });
    expect(join).toBeDisabled();
    await user.selectOptions(screen.getByLabelText('Goal'), 'strength');
    await user.selectOptions(screen.getByLabelText('Usual start time'), '06:30');
    await user.click(screen.getByRole('checkbox', { name: /I agree to share/ }));
    await user.click(join);
    await waitFor(() => expect(router.state.location.pathname).toBe('/member/buddy'));
    const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')!;
    expect(JSON.parse(String(put[1]!.body))).toEqual({
      goal: 'strength',
      usualSlot: '06:30',
      workoutType: 'weights',
      level: 'beginner',
      bio: 'Hello',
      womenOnly: false,
      consent: true,
    });
  });

  it('picks workout type and level from chip groups (radio buttons) and sends them', async () => {
    const fetchMock = mockFetch(
      base(me({ gender: 'female', womenOnly: { available: false, reason: 'not_verified' } }), {
        'PUT /api/buddy/profile': () => ({ status: 201, body: { profile: PROFILE } }),
      }),
    );
    const user = userEvent.setup();
    renderApp('/member/buddy/profile');
    await screen.findByRole('heading', { name: 'Set up Gym Buddy' });
    const workout = within(screen.getByRole('group', { name: 'Workout type' }));
    expect(workout.getByRole('radio', { name: 'Weights' })).toBeChecked();
    await user.click(workout.getByRole('radio', { name: 'Cardio' }));
    expect(workout.getByRole('radio', { name: 'Cardio' })).toBeChecked();
    expect(workout.getByRole('radio', { name: 'Weights' })).not.toBeChecked();
    const level = within(screen.getByRole('group', { name: 'Level' }));
    await user.click(level.getByRole('radio', { name: 'Advanced' }));
    await user.click(screen.getByRole('checkbox', { name: /I agree to share/ }));
    await user.click(screen.getByRole('button', { name: 'Join Gym Buddy' }));
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(true),
    );
    const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')!;
    expect(JSON.parse(String(put[1]!.body))).toMatchObject({
      workoutType: 'cardio',
      level: 'advanced',
    });
  });

  it('asks for gender only when the record has none and sends it', async () => {
    const fetchMock = mockFetch(
      base(me({ gender: null }), {
        'PUT /api/buddy/profile': () => ({ status: 201, body: { profile: PROFILE } }),
      }),
    );
    const user = userEvent.setup();
    renderApp('/member/buddy/profile');
    const gender = await screen.findByLabelText(/^Gender/);
    const join = screen.getByRole('button', { name: 'Join Gym Buddy' });
    await user.click(screen.getByRole('checkbox', { name: /I agree to share/ }));
    expect(join).toBeDisabled();
    await user.selectOptions(gender, 'female');
    await user.click(join);
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([, i]) => i?.method === 'PUT')).toBe(true),
    );
    const put = fetchMock.mock.calls.find(([, i]) => i?.method === 'PUT')!;
    expect(JSON.parse(String(put[1]!.body)).gender).toBe('female');
  });

  it('maps a bio_contact_info error to its message', async () => {
    mockFetch(
      base(me({ profile: PROFILE }), {
        'PUT /api/buddy/profile': () => ({
          status: 400,
          body: { error: { code: 'bio_contact_info', message: 'x' } },
        }),
      }),
    );
    const user = userEvent.setup();
    renderApp('/member/buddy/profile');
    await user.click(await screen.findByRole('button', { name: 'Save profile' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Remove phone numbers, emails and links from your note.',
    );
  });

  it('enables the women-only switch for a verified woman', async () => {
    mockFetch(
      base(
        me({ gender: 'female', womenOnly: { available: true, reason: null }, profile: PROFILE }),
      ),
    );
    renderApp('/member/buddy/profile');
    expect(await screen.findByRole('switch', { name: 'Women-only matching' })).toBeEnabled();
  });

  it('opt-out asks for confirmation, deletes the profile and returns home (B-11)', async () => {
    const fetchMock = mockFetch(
      base(me({ profile: PROFILE }), {
        'DELETE /api/buddy/profile': () => ({ body: null }),
      }),
    );
    const user = userEvent.setup();
    const router = renderApp('/member/buddy/profile');
    await user.click(
      await screen.findByRole('button', { name: /Opt out and delete my Gym Buddy/ }),
    );
    const dialog = await screen.findByRole('dialog', { name: 'Delete your Gym Buddy profile?' });
    expect(fetchMock.mock.calls.some(([, i]) => i?.method === 'DELETE')).toBe(false);
    await user.click(
      Array.from(dialog.querySelectorAll('button')).find(
        (b) => b.textContent === 'Opt out and delete',
      )!,
    );
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([, i]) => i?.method === 'DELETE')).toBe(true),
    );
    await waitFor(() => expect(router.state.location.pathname).toBe('/member/buddy'));
  });

  it('shows an error with Retry when the profile cannot load', async () => {
    mockFetch({ ...asRole('member'), 'GET /api/buddy/me': () => ({ status: 500, body: {} }) });
    renderApp('/member/buddy/profile');
    expect(await screen.findByText('Could not load Gym Buddy.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });
});
