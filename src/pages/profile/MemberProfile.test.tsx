import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { myLevels } from '../../test/levelsApi';
import { badges, measurements } from '../../test/progressApi';
import { asRole, mockFetch, renderApp } from '../../test/render';

vi.mock('../../lib/media/prepareImage', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/media/prepareImage')>()),
  prepareImage: vi.fn(async () => ({
    blob: new Blob(['x'], { type: 'image/webp' }),
    width: 10,
    height: 10,
  })),
}));

afterEach(() => vi.unstubAllGlobals());

// 2026-12-14 is a Monday, so the 12 weeks run Mon 28 Sep to Sun 20 Dec.
const TODAY = '2026-12-14';
const VISITS = [
  '2026-09-27', // before the first column: not counted
  '2026-09-28',
  '2026-10-15',
  '2026-11-30',
  '2026-12-13',
  '2026-12-14',
];
const streak = (best: number) => ({
  state: 'active',
  current: 2,
  best,
  checkedInToday: true,
  lastCheckInDate: TODAY,
  restDaysLeft: 2,
});
const handlers = (best = 9, extra: Record<string, never | (() => { body: unknown })> = {}) => ({
  ...asRole('member'),
  'GET /api/auth/csrf': () => ({ body: { csrfToken: 'x' } }),
  'GET /api/members/me/preferences': () => ({ body: { rankingOptOut: false } }),
  'GET /api/members/me/membership': () => ({
    body: {
      current: {
        id: 'ms1',
        plan: { name: '3 months', modeName: 'Pilates', durationMonths: 3 },
        startDate: '2026-12-01',
        endDate: '2027-02-28',
        state: 'active',
        renewal: null,
        daysLeft: 73,
        batchLabel: null,
        trainer: null,
        offer: null,
        feePaise: 800000,
        discountPaise: 0,
        pricePaise: 800000,
        paidPaise: 800000,
        balancePaise: 0,
        soldOn: '2026-12-01',
      },
      upcoming: null,
      history: [],
      trainer: null,
      batchLabel: null,
    },
  }),
  'GET /api/check-ins/me?days=84': () => ({
    body: { today: TODAY, dates: VISITS, streak: streak(best) },
  }),
  'GET /api/members/me/badges': () => ({ body: badges() }),
  'GET /api/members/me/levels': () => ({ body: myLevels() }),
  ...extra,
});

async function open(best?: number, extra = {}) {
  const fetchMock = mockFetch(handlers(best, extra));
  renderApp('/member/profile');
  await screen.findByRole('link', { name: 'Pilates · 3 months' });
  return { fetchMock, user: userEvent.setup() };
}

describe('Member profile', () => {
  it('renders the sections in order, with Log out last', async () => {
    await open();
    await screen.findByRole('heading', { name: 'Check-ins' });
    await screen.findByRole('heading', { name: 'Badges' });
    expect(screen.getAllByText('Test').length).toBeGreaterThan(0); // the big name
    const titles = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(titles).toEqual([
      'Badges',
      'Check-ins',
      'Full details',
      'Change password',
      'Preferences',
    ]);
    const logout = screen.getByRole('button', { name: 'Log out' });
    const prefs = screen.getByRole('heading', { name: 'Preferences' });
    expect(prefs.compareDocumentPosition(logout) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const buttons = screen.getAllByRole('button');
    expect(buttons[buttons.length - 1]).toBe(logout);
    expect(screen.getByRole('switch', { name: 'Include me in gym rankings' })).toBeInTheDocument();
  });

  it('shows visits, streak and best streak under the header', async () => {
    await open(9);
    const stats = within(screen.getByRole('region', { name: 'Your numbers' }));
    // The same count as the heatmap: the visit before its first column is not counted.
    expect(stats.getByText('Visits · 12 wk').parentElement).toHaveTextContent('5');
    expect(stats.getByText('Streak').parentElement).toHaveTextContent('2 days');
    expect(stats.getByText('Best streak').parentElement).toHaveTextContent('9 days');
  });

  it('shows the latest weight and body fat with their change, linking to Progress', async () => {
    await open(9, {
      'GET /api/members/me/progress': () => ({
        body: { measurements: measurements(TODAY), weightChangeKg: -3.3 },
      }),
    });
    const snap = within(await screen.findByRole('region', { name: 'Progress' }));
    expect(snap.getByRole('link', { name: 'See all' })).toHaveAttribute('href', '/member/progress');
    const [weight, fat] = snap.getAllByRole('listitem');
    expect(weight).toHaveTextContent('Weight79.1 kg-3.3 kg since first');
    expect(fat).toHaveTextContent('Body fat22.1%-1.9% since first');
  });

  it('shows no progress row before the first measurement', async () => {
    await open(9, {
      'GET /api/members/me/progress': () => ({ body: { measurements: [], weightChangeKg: null } }),
    });
    await screen.findByRole('heading', { name: 'Badges' });
    expect(screen.queryByRole('region', { name: 'Progress' })).not.toBeInTheDocument();
  });

  it('shows initials in the avatar when there is no photo', async () => {
    await open();
    expect(screen.getByRole('button', { name: 'Profile photo options' })).toHaveTextContent('T');
  });

  it('keeps details read-only until Edit, and Cancel goes back', async () => {
    const { user } = await open();
    const details = within(screen.getByRole('region', { name: 'Full details' }));
    expect(details.getByText('test@boss.local')).toBeInTheDocument();
    expect(details.getByText('+91 90000 00004')).toBeInTheDocument();
    expect(details.queryByLabelText('Mobile number (10 digits)')).not.toBeInTheDocument();
    await user.click(details.getByRole('button', { name: 'Edit' }));
    expect(details.getByLabelText('Mobile number (10 digits)')).toBeInTheDocument();
    expect(details.getByRole('button', { name: 'Save number' })).toBeInTheDocument();
    await user.click(details.getByRole('button', { name: 'Cancel' }));
    expect(details.queryByLabelText('Mobile number (10 digits)')).not.toBeInTheDocument();
    expect(details.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
  });

  it('saves a new number from the details form', async () => {
    const { user, fetchMock } = await open(9, {
      'PATCH /api/auth/me': () => ({
        body: {
          user: {
            id: '1',
            firstName: 'Test',
            email: 'test@boss.local',
            phone: '+919876543210',
            avatarUrl: null,
            role: 'member',
          },
          mustChangePassword: false,
        },
      }),
    });
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    await user.type(screen.getByLabelText('Mobile number (10 digits)'), '9876543210');
    await user.click(screen.getByRole('button', { name: 'Save number' }));
    expect(await screen.findByText('Mobile number saved.')).toBeInTheDocument();
    expect(screen.getByText('+91 98765 43210')).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([, i]) => i?.method === 'PATCH')).toBe(true);
  });

  it('keeps the password form collapsed until the button is pressed', async () => {
    const { user } = await open();
    expect(screen.queryByLabelText('New password')).not.toBeInTheDocument();
    const toggle = screen.getByRole('button', { name: 'Change password' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveAttribute('aria-controls', 'pw-panel');
    await user.click(toggle);
    expect(screen.getByLabelText('New password')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hide' })).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById('pw-panel')).toContainElement(
      screen.getByLabelText('New password'),
    );
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByLabelText('New password')).not.toBeInTheDocument();
  });

  it('hides the password form again after a successful change', async () => {
    const { user } = await open(9, {
      'POST /api/auth/change-password': () => ({
        body: {
          user: {
            id: '1',
            firstName: 'Test',
            email: 'test@boss.local',
            phone: '+919000000004',
            avatarUrl: null,
            role: 'member',
          },
          mustChangePassword: false,
        },
      }),
    });
    await user.click(screen.getByRole('button', { name: 'Change password' }));
    await user.type(screen.getByLabelText(/^Current password/), 'old-password-123');
    await user.type(screen.getByLabelText('New password'), 'a-brand-new-passphrase');
    await user.type(screen.getByLabelText('Confirm new password'), 'a-brand-new-passphrase');
    await user.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByText(/Password changed/)).toBeInTheDocument();
    expect(screen.queryByLabelText('New password')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Change password' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  it('draws 84 heatmap cells and counts the visits inside the 12 weeks', async () => {
    await open();
    const card = await screen.findByRole('region', { name: 'Check-ins' });
    await within(card).findByText('Last 12 weeks · 5 visits');
    const cells = card.querySelectorAll('[data-day]');
    expect(cells).toHaveLength(84);
    expect(card.querySelectorAll('[data-visited="true"]')).toHaveLength(5);
    expect(cells[0]).toHaveAttribute('data-day', '2026-09-28'); // Monday first
    expect(cells[83]).toHaveAttribute('data-day', '2026-12-20');
    // Past days speak for themselves; the six days after today are silent placeholders.
    const days = within(card).getAllByRole('listitem');
    expect(days).toHaveLength(78);
    expect(days[77]).toHaveTextContent('Mon 14 Dec, checked in, today');
    expect(days[76]).toHaveTextContent('Sun 13 Dec, checked in');
    expect(days[75]).toHaveTextContent('Sat 12 Dec, no check-in');
    expect(card).toHaveTextContent('5 visits in the last 12 weeks.');
  });

  it('shows the ten badges from the API, earned or locked in words, with no sample tag', async () => {
    const { fetchMock } = await open();
    const badges = await screen.findByRole('region', { name: /Badges/ });
    await within(badges).findByText('7 of 10');
    expect(within(badges).queryByText('Sample data')).not.toBeInTheDocument();
    expect(fetchMock.mock.calls.map(([u]) => String(u))).toContain('/api/members/me/badges');
    const item = (name: string) => within(badges).getByText(name).closest('li')!;
    expect(item('21-day streak')).toHaveTextContent('locked');
    expect(item('Protein pro')).toHaveTextContent('earned');
    expect(item('First visit')).toHaveTextContent('earned');
    expect(item('100 check-ins')).toHaveTextContent('locked');
    expect(item('Diet week')).toHaveTextContent('locked');
    expect(within(badges).queryByText('Hydration hero')).not.toBeInTheDocument();
    expect(within(badges).queryByText('Pilates path')).not.toBeInTheDocument();
    expect(within(badges).getAllByRole('listitem')).toHaveLength(10);
  });

  it('shows the level card from the API as a link to the Levels page', async () => {
    await open();
    const link = await screen.findByRole('link', { name: /Level 7 · 2,340 XP/ });
    expect(link).toHaveAttribute('href', '/member/levels');
    expect(link).toHaveTextContent('660 XP to Level 8');
    expect(within(link).queryByText('Sample data')).not.toBeInTheDocument();
  });

  it('shows the badges card with the preview flag off (it is real now)', async () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_PREVIEW_PAGES', '');
    await open(9);
    expect(await screen.findByRole('region', { name: /Badges/ })).toBeInTheDocument();
    vi.unstubAllEnvs();
  });

  it('leaves the badges card out when they cannot be loaded', async () => {
    await open(9, { 'GET /api/members/me/badges': () => ({ status: 500, body: {} }) as never });
    await screen.findByRole('heading', { name: 'Check-ins' });
    expect(screen.queryByRole('region', { name: /Badges/ })).not.toBeInTheDocument();
  });
});

class FakeXhr {
  static last: FakeXhr | null = null;
  static reply = { status: 200, body: {} as unknown };
  headers: Record<string, string> = {};
  upload: { onprogress?: (e: unknown) => void } = {};
  withCredentials = false;
  status = 0;
  responseText = '';
  statusText = '';
  onload?: () => void;
  onerror?: () => void;
  ontimeout?: () => void;
  method = '';
  url = '';
  sent: FormData | null = null;
  constructor() {
    FakeXhr.last = this;
  }
  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }
  setRequestHeader(k: string, v: string) {
    this.headers[k] = v;
  }
  send(form: FormData) {
    this.sent = form;
    queueMicrotask(() => {
      this.upload.onprogress?.({ lengthComputable: true, loaded: 5, total: 10 });
      this.status = FakeXhr.reply.status;
      this.responseText = JSON.stringify(FakeXhr.reply.body);
      this.onload?.();
    });
  }
}

describe('Profile photo', () => {
  const PHOTO = '/media/u/avatar/2026/12/abc/full.webp';
  const session = (avatarUrl: string | null) => ({
    user: {
      id: '1',
      firstName: 'Test',
      email: 'test@boss.local',
      phone: '+919000000004',
      avatarUrl,
      role: 'member',
    },
    mustChangePassword: false,
  });
  const withPhoto = (extra = {}) => ({
    'GET /api/auth/me': () => ({ body: session(PHOTO) }),
    ...extra,
  });
  const avatarButton = () => screen.getByRole('button', { name: 'Profile photo options' });
  const menu = () => screen.findByRole('dialog', { name: 'Profile photo options' });

  it('has no separate Change photo button: the avatar opens the menu', async () => {
    const { user } = await open();
    expect(screen.queryByRole('button', { name: 'Change photo' })).not.toBeInTheDocument();
    const avatar = avatarButton();
    expect(avatar).toHaveAttribute('aria-haspopup', 'dialog');
    await user.click(avatar);
    expect(await menu()).toBeInTheDocument();
  });

  it('with a photo the menu offers View, Change and Remove', async () => {
    const { user } = await open(9, withPhoto());
    await user.click(avatarButton());
    const dialog = await menu();
    expect(
      within(dialog)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['View photo', 'Change photo', 'Remove photo']);
  });

  it('without a photo the menu offers only Choose photo', async () => {
    const { user } = await open();
    await user.click(avatarButton());
    const dialog = await menu();
    expect(
      within(dialog)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Choose photo']);
  });

  it('closes when the dialog closes (Escape, outside tap) and gives focus back to the avatar', async () => {
    const { user } = await open();
    await user.click(avatarButton());
    const dialog = await menu();
    dialog.dispatchEvent(new Event('close'));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Profile photo options' })).toBeNull(),
    );
    expect(avatarButton()).toHaveFocus();
  });

  it('View opens the photo large in a dialog with alt text and a close button', async () => {
    const { user } = await open(9, withPhoto());
    await user.click(avatarButton());
    await user.click(within(await menu()).getByRole('button', { name: 'View photo' }));
    const viewer = await screen.findByRole('dialog', { name: 'Profile photo' });
    expect(within(viewer).getByRole('img', { name: 'Profile photo of Test' })).toHaveAttribute(
      'src',
      PHOTO,
    );
    await user.click(within(viewer).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Profile photo' })).toBeNull());
    expect(avatarButton()).toHaveFocus();
  });

  it('Change opens the file chooser at once', async () => {
    const { user } = await open(9, withPhoto());
    const clicked = vi.fn();
    const input = screen.getByTestId('avatar-file');
    input.addEventListener('click', clicked);
    await user.click(avatarButton());
    await user.click(within(await menu()).getByRole('button', { name: 'Change photo' }));
    expect(clicked).toHaveBeenCalledTimes(1);
    expect(input).toHaveAttribute('accept', 'image/*');
  });

  it('uploads through the API and shows the new photo at once', async () => {
    vi.stubGlobal('XMLHttpRequest', FakeXhr);
    FakeXhr.reply = { status: 200, body: session(PHOTO) };
    URL.createObjectURL = vi.fn(() => 'blob:preview');
    URL.revokeObjectURL = vi.fn();
    const { user } = await open();
    await user.upload(
      screen.getByTestId('avatar-file'),
      new File(['png'], 'me.png', { type: 'image/png' }),
    );
    const avatar = avatarButton();
    await waitFor(() => expect(avatar.querySelector('img')).not.toBeNull());
    expect(avatar.querySelector('img')).toHaveAttribute('src', PHOTO);
    const xhr = FakeXhr.last!;
    expect([xhr.method, xhr.url]).toEqual(['PUT', '/api/users/me/avatar']);
    expect(xhr.headers['X-CSRF-Token']).toBe('x');
    expect(xhr.sent!.get('file')).toBeInstanceOf(Blob);
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Profile photo' })).toBeNull());
  });

  it('shows the server error and keeps the old avatar', async () => {
    vi.stubGlobal('XMLHttpRequest', FakeXhr);
    FakeXhr.reply = {
      status: 415,
      body: { error: { code: 'unsupported_image', message: 'Only photos' } },
    };
    const { user } = await open();
    await user.upload(
      screen.getByTestId('avatar-file'),
      new File(['x'], 'me.png', { type: 'image/png' }),
    );
    const dialog = await screen.findByRole('dialog', { name: 'Profile photo' });
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Only photos (JPEG, PNG or WebP) can be used.',
    );
    expect(avatarButton()).toHaveTextContent('T');
  });

  it('Remove asks first, then calls DELETE and falls back to initials', async () => {
    const { user, fetchMock } = await open(
      9,
      withPhoto({ 'DELETE /api/users/me/avatar': () => ({ body: session(null) }) }),
    );
    const avatar = avatarButton();
    expect(avatar.querySelector('img')).toHaveAttribute('src', PHOTO);
    const drawerUser = screen.getByRole('link', { name: 'Test, open profile' });
    expect(drawerUser.querySelector('img')).toHaveAttribute('src', PHOTO);
    await user.click(avatar);
    await user.click(within(await menu()).getByRole('button', { name: 'Remove photo' }));
    const confirm = await screen.findByRole('dialog', { name: 'Remove your profile photo?' });
    expect(fetchMock.mock.calls.some(([, i]) => i?.method === 'DELETE')).toBe(false);
    await user.click(within(confirm).getByRole('button', { name: 'Remove photo' }));
    await waitFor(() => expect(avatar.querySelector('img')).toBeNull());
    expect(drawerUser.querySelector('img')).toBeNull();
    expect(avatar).toHaveTextContent('T');
    expect(fetchMock.mock.calls.some(([, i]) => i?.method === 'DELETE')).toBe(true);
  });

  it('cancelling the Remove confirmation keeps the photo and calls nothing', async () => {
    const { user, fetchMock } = await open(9, withPhoto());
    await user.click(avatarButton());
    await user.click(within(await menu()).getByRole('button', { name: 'Remove photo' }));
    const confirm = await screen.findByRole('dialog', { name: 'Remove your profile photo?' });
    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }));
    expect(avatarButton().querySelector('img')).toHaveAttribute('src', PHOTO);
    expect(fetchMock.mock.calls.some(([, i]) => i?.method === 'DELETE')).toBe(false);
  });
});
