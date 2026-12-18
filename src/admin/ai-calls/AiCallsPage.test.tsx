import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetPreviewStores } from '../../preview/store';
import { expectNoOutreach, renderPreview } from '../../preview/testing';
import { asRole, mockFetch, renderApp } from '../../test/render';
import AiCallsPage from './AiCallsPage';
import { DEMO_TRANSCRIPT, demoCalls } from './demoData';

afterEach(() => {
  resetPreviewStores();
  vi.unstubAllGlobals();
});

const card = (text: string | RegExp) => within(screen.getByText(text).closest('li')!);

describe('AI calls: Calls', () => {
  it('lists the five sample calls with masked numbers and the outcome in words', async () => {
    const { fetchMock } = await renderPreview(<AiCallsPage />, { role: 'admin' });
    expect(screen.getByRole('heading', { level: 1, name: 'AI calls' })).toBeInTheDocument();
    expect(screen.getByText('Sample data')).toBeInTheDocument();
    const panel = within(screen.getByRole('tabpanel'));
    expect(panel.getAllByRole('listitem').filter((li) => li.querySelector('h3'))).toHaveLength(5);
    const first = card('Would be saved as a lead: Ananya, Pilates, evenings');
    expect(first.getByText('Today 10:42')).toBeInTheDocument();
    expect(first.getByText('Length 2:35')).toBeInTheDocument();
    expect(first.getByText('Caller +91 ••••• •1031')).toBeInTheDocument();
    expect(first.getByText('Genuine')).toBeInTheDocument();
    expect(card('Not a lead: a loan offer').getByText('Length 0:48')).toBeInTheDocument();
    expect(
      card('Existing member (Kabir), renewal question, passed to the front desk').getByText(
        'Yesterday 19:05',
      ),
    ).toBeInTheDocument();
    expect(
      card('Would be saved as a lead: Vivek, weight loss, mornings').getByText('Language: Hindi'),
    ).toBeInTheDocument();
    expect(card('Voicemail, callback requested').getByText('After hours')).toBeInTheDocument();
    // No row links anywhere, least of all to Inquiries.
    expect(within(panel.getAllByRole('list')[0]!).queryAllByRole('link')).toHaveLength(0);
    expectNoOutreach(fetchMock);
  });

  it('filters into Leads and Not leads with counts', async () => {
    const user = userEvent.setup();
    await renderPreview(<AiCallsPage />, { role: 'owner' });
    const tabs = within(screen.getByRole('tablist', { name: 'Calls shown' }));
    expect(tabs.getAllByRole('tab').map((t) => t.textContent)).toEqual([
      'All 5',
      'Leads 2',
      'Not leads 3',
    ]);
    await user.click(tabs.getByRole('tab', { name: /^Leads/ }));
    expect(screen.getAllByText('Genuine')).toHaveLength(2);
    expect(screen.queryByText('Not a lead: a loan offer')).not.toBeInTheDocument();
    await user.click(tabs.getByRole('tab', { name: /^Not leads/ }));
    expect(screen.queryByText('Genuine')).not.toBeInTheDocument();
    expect(screen.getByText('Not a lead: a loan offer')).toBeInTheDocument();
  });

  it('opens the transcript of the first call: eight lines, the assistant says it is an AI and recorded', async () => {
    const user = userEvent.setup();
    await renderPreview(<AiCallsPage />, { role: 'owner' });
    await user.click(screen.getByRole('button', { name: 'View transcript' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Call transcript' }));
    expect(dialog.getAllByRole('listitem')).toHaveLength(8);
    expect(
      dialog.getByText(
        /This is the BOSS Fitness AI assistant|this is the BOSS Fitness AI assistant/,
      ),
    ).toBeInTheDocument();
    expect(dialog.getByText(/This call is recorded/)).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog', { name: 'Call transcript' })).not.toBeInTheDocument();
  });

  it('keeps full numbers out of the sample', () => {
    const all = JSON.stringify([demoCalls(), DEMO_TRANSCRIPT]);
    expect(all).not.toMatch(/\d{6,}|\+91/);
  });
});

describe('AI calls: Settings', () => {
  it('is for the owner only: the admin sees no Settings tab', async () => {
    await renderPreview(<AiCallsPage />, { role: 'admin', path: '/?tab=settings' });
    expect(screen.queryByRole('tab', { name: 'Settings' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Receptionist settings' }),
    ).not.toBeInTheDocument();
  });

  it('shows the receptionist on, the rule and the hand-off, and saves hours and greeting locally', async () => {
    const user = userEvent.setup();
    const { fetchMock } = await renderPreview(<AiCallsPage />, {
      role: 'owner',
      path: '/?tab=settings',
    });
    expect(screen.getByText('Never quote fees; offer a trial and a callback')).toBeInTheDocument();
    expect(screen.getByText('Front desk (sample)')).toBeInTheDocument();
    expect(screen.getByText('English, Hindi')).toBeInTheDocument();
    const from = screen.getByLabelText('Answers from');
    expect(from).toHaveValue('06:00');
    expect(screen.getByLabelText('Answers until')).toHaveValue('22:00');
    await user.clear(screen.getByLabelText('Answers until'));
    await user.type(screen.getByLabelText('Answers until'), '05:00');
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a start time before the end time.');
    await user.clear(screen.getByLabelText('Answers until'));
    await user.type(screen.getByLabelText('Answers until'), '21:00');
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    expect(screen.getByRole('status')).toHaveTextContent('Changed in this preview (not saved)');
    expectNoOutreach(fetchMock);
  });

  it('opens the Not sent sheet for Place a test call', async () => {
    const user = userEvent.setup();
    const { fetchMock } = await renderPreview(<AiCallsPage />, {
      role: 'owner',
      path: '/?tab=settings',
    });
    await user.click(screen.getByRole('button', { name: 'Place a test call' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Not sent' }));
    expect(dialog.getByText(/place a test call to the receptionist/)).toBeInTheDocument();
    expectNoOutreach(fetchMock);
  });
});

describe('AI calls route', () => {
  it.each(['owner', 'admin'] as const)('opens for the %s', async (role) => {
    mockFetch(asRole(role));
    renderApp('/admin/ai-calls');
    expect(await screen.findByRole('heading', { level: 1, name: 'AI calls' })).toBeInTheDocument();
  });

  it.each(['trainer', 'member'] as const)('sends a %s back to their own home', async (role) => {
    mockFetch(asRole(role));
    const router = renderApp('/admin/ai-calls');
    await screen.findByRole('navigation', { name: 'Primary' });
    expect(router.state.location.pathname).toBe(
      role === 'trainer' ? '/trainer/overview' : '/member/home',
    );
  });
});
