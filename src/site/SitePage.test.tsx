import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asRole, mockFetch, renderApp, signedOut } from '../test/render';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

async function openSite(handlers: Record<string, never | (() => { body: unknown })> = signedOut) {
  const fetchMock = mockFetch(handlers as Parameters<typeof mockFetch>[0]);
  const router = renderApp('/site');
  await screen.findByRole('heading', { level: 1, name: /BOSS Fitness, Gandhipark/ });
  return { fetchMock, router };
}

describe('Public website preview', () => {
  it('opens signed out without a redirect to /login, and says it is a preview', async () => {
    const { router } = await openSite();
    expect(router.state.location.pathname).toBe('/site');
    expect(screen.getByRole('note')).toHaveTextContent(
      'This website is a preview and is not live.',
    );
    expect(screen.queryByRole('navigation', { name: 'Primary' })).not.toBeInTheDocument();
  });

  it('is kept out of search results', async () => {
    await openSite();
    await waitFor(() =>
      expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute(
        'content',
        'noindex',
      ),
    );
    expect(document.title).toBe('BOSS Fitness, Gandhipark (preview)');
  });

  it('shows programmes, timings, coaches by first name, plan names without fees and the made-up contact', async () => {
    await openSite();
    const section = (name: string) => within(screen.getByRole('region', { name }));
    expect(section('Programmes').getAllByRole('listitem')).toHaveLength(3);
    expect(section('Programmes').getByText('HYROX bootcamp')).toBeInTheDocument();
    expect(section('Timings').getByText('05:30–22:00')).toBeInTheDocument();
    expect(section('Timings').getByText('07:00–12:00')).toBeInTheDocument();
    const coaches = section('Coaches');
    expect(
      coaches.getAllByRole('listitem').map((li) => li.querySelector('h3')?.textContent),
    ).toEqual(['Rahul', 'Neha', 'Amit', 'Sana', 'Vikram']);
    expect(coaches.getByText('Nutrition coaching')).toBeInTheDocument();
    const plans = section('Plans');
    expect(plans.getAllByText('Ask at the desk for fees.')).toHaveLength(4);
    expect(plans.queryByText(/₹|Rs\./)).not.toBeInTheDocument();
    expect(screen.getByText('Boss Gandhipark (sample address)')).toBeInTheDocument();
    expect(screen.getByText('Phone: +91 90000 00000 (sample)')).toBeInTheDocument();
    expect(
      document.querySelectorAll(
        'a[href^="tel:"], a[href^="mailto:"], a[href^="sms:"], a[href*="wa.me"]',
      ),
    ).toHaveLength(0);
    // Anchor navigation to each section.
    const nav = within(screen.getByRole('navigation', { name: 'Website sections' }));
    expect(nav.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([
      '#programmes',
      '#timings',
      '#coaches',
      '#plans',
      '#enquire',
    ]);
  });

  it('checks the enquiry locally and shows what is missing', async () => {
    const user = userEvent.setup();
    const { fetchMock } = await openSite();
    await user.click(screen.getByRole('button', { name: 'Send enquiry' }));
    expect(screen.getByText('Enter your name.')).toBeInTheDocument();
    expect(screen.getByText('Enter a valid 10-digit Indian mobile number.')).toBeInTheDocument();
    expect(screen.getByText('Tick the box so we may contact you.')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Mobile number (10 digits)'), '5123456789');
    await user.click(screen.getByRole('button', { name: 'Send enquiry' }));
    expect(screen.getByText('Enter a valid 10-digit Indian mobile number.')).toBeInTheDocument();
    expect(fetchMock.mock.calls.every(([u]) => String(u).endsWith('/auth/me'))).toBe(true);
  });

  it('says Not sent, keeps the values and makes no network call, even with the honeypot filled', async () => {
    const user = userEvent.setup();
    const { fetchMock } = await openSite();
    const before = fetchMock.mock.calls.length;
    await user.type(screen.getByLabelText('Your name'), 'Ananya');
    await user.type(screen.getByLabelText('Mobile number (10 digits)'), '9876543210');
    await user.selectOptions(screen.getByLabelText('Goal'), 'Build muscle');
    await user.selectOptions(screen.getByLabelText('Preferred time'), 'Evening');
    await user.type(screen.getByLabelText('Message (optional)'), 'Pilates in the evening');
    await user.type(screen.getByLabelText('Leave this empty'), 'spam');
    await user.click(
      screen.getByRole('checkbox', { name: 'BOSS Fitness may contact me about membership' }),
    );
    await user.click(screen.getByRole('button', { name: 'Send enquiry' }));
    expect(screen.getByRole('status')).toHaveTextContent(
      'Not sent. This website is a preview, so your enquiry did not reach us. Please visit the front desk.',
    );
    expect(screen.getByLabelText('Your name')).toHaveValue('Ananya');
    expect(screen.getByLabelText('Message (optional)')).toHaveValue('Pilates in the evening');
    expect(screen.getByText('22 of 300')).toBeInTheDocument();
    expect(fetchMock.mock.calls.length).toBe(before);
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false);
  });

  it('keeps the message to 300 characters', async () => {
    await openSite();
    expect(screen.getByLabelText('Message (optional)')).toHaveAttribute('maxlength', '300');
  });

  it('opens the same way for a signed-in owner', async () => {
    const { router } = await openSite(asRole('owner'));
    expect(router.state.location.pathname).toBe('/site');
  });
});
