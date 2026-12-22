import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CallRow, CallSettings, CallStatus } from '@contract';
import { CALL_SETTINGS_DEFAULT } from '@contract';
import { todayIst } from '../../lib/dates';
import { calls, expectNoOutsideLinks, renderPreview, type FakeApi } from '../../preview/testing';
import { asRole, mockFetch, renderApp } from '../../test/render';
import AiCallsPage from './AiCallsPage';

afterEach(() => {
  vi.unstubAllGlobals();
});

const at = (time: string) => `${todayIst()}T${time}:00+05:30`;
const row = (id: string, over: Partial<CallRow>): CallRow => ({
  id,
  at: at('10:00'),
  durationSec: 125,
  callerMasked: '+91 ••••• •1031',
  language: 'en',
  outcome: 'not_lead',
  lead: null,
  leadStatus: 'none',
  inquiryId: null,
  existingMember: null,
  summary: null,
  hasTranscript: false,
  ...over,
});

const LEAD = row('c1', {
  at: at('18:05'),
  language: 'hi',
  outcome: 'lead',
  lead: { name: 'Sunita', goal: 'fat_loss', preferredTime: 'evening' },
  leadStatus: 'created',
  inquiryId: 'inq-1',
  hasTranscript: true,
});
const MEMBER = row('c2', {
  at: at('12:30'),
  outcome: 'existing_member',
  existingMember: { firstName: 'Kabir' },
});
const SPAM = row('c3', { at: at('09:15'), summary: 'A loan offer.', durationSec: 40 });
const OLDER = row('c4', { at: at('07:00'), outcome: 'voicemail', durationSec: null });

function aiApi(status: Partial<CallStatus> = {}) {
  const state = {
    settings: { ...CALL_SETTINGS_DEFAULT } as CallSettings,
    status: { provider: 'generic', configured: true, enabled: false, live: false, ...status },
    patches: [] as unknown[],
  };
  const api: FakeApi = (method, url, body) => {
    const [path, query = ''] = url.split('?');
    const q = new URLSearchParams(query);
    if (method === 'GET' && path === '/admin/ai-calls') {
      const view = q.get('view');
      if (view === 'leads') return { body: { calls: [LEAD], nextCursor: null } };
      if (view === 'not_leads') return { body: { calls: [MEMBER, SPAM], nextCursor: null } };
      return q.get('cursor') === 'p2'
        ? { body: { calls: [OLDER], nextCursor: null } }
        : { body: { calls: [LEAD, MEMBER, SPAM], nextCursor: 'p2' } };
    }
    if (method === 'GET' && path === '/admin/ai-calls/status') return { body: state.status };
    if (method === 'GET' && path === '/admin/ai-calls/settings') return { body: state.settings };
    if (method === 'PATCH' && path === '/admin/ai-calls/settings') {
      state.patches.push(body);
      state.settings = { ...state.settings, ...(body as Partial<CallSettings>) };
      state.status = {
        ...state.status,
        enabled: state.settings.enabled,
        live: state.settings.enabled,
      };
      return { body: state.settings };
    }
    if (method === 'GET' && path === '/admin/ai-calls/c1/transcript')
      return {
        body: {
          lines: [
            {
              from: 'assistant',
              text: 'Hello, this is the BOSS Fitness assistant, an AI. This call is recorded.',
            },
            { from: 'caller', text: 'I want to lose weight, evenings.' },
          ],
        },
      };
    return undefined;
  };
  return { api, state };
}

const card = (time: string) =>
  within(screen.getByRole('heading', { name: `Today ${time}` }).closest('li')!);

describe('AI calls: Calls', () => {
  it('lists the calls from the API with masked numbers and the outcome in words', async () => {
    const { api } = aiApi();
    const { fetchMock } = await renderPreview(<AiCallsPage />, { role: 'admin', api });
    await screen.findByRole('heading', { name: 'Today 18:05' });
    expect(screen.queryByText('Sample data')).not.toBeInTheDocument();
    expect(calls(fetchMock)).toEqual(
      expect.arrayContaining(['GET /admin/ai-calls?view=all', 'GET /admin/ai-calls/status']),
    );
    const lead = card('18:05');
    expect(lead.getByText('Lead: Sunita, Fat loss, Evening')).toBeInTheDocument();
    expect(lead.getByText('Saved as a new inquiry')).toBeInTheDocument();
    expect(lead.getByText('Caller +91 ••••• •1031')).toBeInTheDocument();
    expect(lead.getByText('Language: Hindi')).toBeInTheDocument();
    expect(lead.getByText('Length 2:05')).toBeInTheDocument();
    expect(lead.getByRole('link', { name: 'Open inquiry' })).toHaveAttribute(
      'href',
      '/admin/inquiries/inq-1',
    );
    expect(
      card('12:30').getByText('Existing member (Kabir), passed to the front desk'),
    ).toBeInTheDocument();
    expect(card('09:15').getByText('A loan offer.')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/\d{5} ?\d{5}|\d{10}/);
    expectNoOutsideLinks();
  });

  it('loads the next page and filters on the server', async () => {
    const user = userEvent.setup();
    const { api } = aiApi();
    const { fetchMock } = await renderPreview(<AiCallsPage />, { role: 'admin', api });
    await user.click(await screen.findByRole('button', { name: 'Show more' }));
    expect(await screen.findByText('Voicemail')).toBeInTheDocument();
    expect(card('07:00').getByText('After hours')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument();
    expect(calls(fetchMock)).toContain('GET /admin/ai-calls?view=all&cursor=p2');

    await user.click(screen.getByRole('tab', { name: 'Leads' }));
    expect(await screen.findByText('Lead: Sunita, Fat loss, Evening')).toBeInTheDocument();
    expect(screen.queryByText(/Existing member/)).not.toBeInTheDocument();
    expect(calls(fetchMock)).toContain('GET /admin/ai-calls?view=leads');
  });

  it('opens the transcript: the assistant says it is an AI and the call is recorded', async () => {
    const user = userEvent.setup();
    const { api } = aiApi();
    const { fetchMock } = await renderPreview(<AiCallsPage />, { role: 'owner', api });
    await screen.findByRole('heading', { name: 'Today 18:05' });
    expect(
      card('12:30').queryByRole('button', { name: 'View transcript' }),
    ).not.toBeInTheDocument();
    await user.click(card('18:05').getByRole('button', { name: 'View transcript' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Call transcript' }));
    expect(await dialog.findByText(/an AI\. This call is recorded\./)).toBeInTheDocument();
    expect(dialog.getByText('I want to lose weight, evenings.')).toHaveAttribute('lang', 'hi');
    expect(calls(fetchMock)).toContain('GET /admin/ai-calls/c1/transcript');
  });

  it('says when no provider is connected', async () => {
    const { api } = aiApi({ provider: null, configured: false });
    await renderPreview(<AiCallsPage />, { role: 'admin', api });
    expect(
      await screen.findByText('No call provider is connected yet, so no calls are stored.'),
    ).toBeInTheDocument();
  });

  it('says so when the calls cannot be loaded', async () => {
    await renderPreview(<AiCallsPage />, { role: 'admin', api: () => ({ status: 500 }) });
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load this. Try again.');
  });
});

describe('AI calls: Settings', () => {
  it('is for the owner only: the admin sees no Settings tab and loads no settings', async () => {
    const { api } = aiApi();
    const { fetchMock } = await renderPreview(<AiCallsPage />, {
      role: 'admin',
      path: '/admin/ai-calls?tab=settings',
      api,
    });
    await screen.findByRole('heading', { name: 'Today 18:05' });
    expect(screen.queryByRole('tab', { name: 'Settings' })).not.toBeInTheDocument();
    expect(calls(fetchMock)).not.toContain('GET /admin/ai-calls/settings');
  });

  it('switches the receptionist on and saves hours, languages and greeting', async () => {
    const user = userEvent.setup();
    const { api, state } = aiApi();
    await renderPreview(<AiCallsPage />, {
      role: 'owner',
      path: '/admin/ai-calls?tab=settings',
      api,
    });
    expect(
      await screen.findByText(
        'The receptionist is connected but switched off. No calls are stored.',
      ),
    ).toBeInTheDocument();
    const on = await screen.findByRole('checkbox', {
      name: 'Answer calls with the AI receptionist',
    });
    expect(on).not.toBeChecked();
    expect(
      screen.getByRole('checkbox', { name: 'Never quote fees; offer a trial and a callback' }),
    ).toBeChecked();
    await user.click(on);
    await user.clear(screen.getByLabelText('Answers from'));
    await user.type(screen.getByLabelText('Answers from'), '07:00');
    await user.click(screen.getByRole('checkbox', { name: 'Hindi' }));
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Saved');
    expect(state.patches).toEqual([
      expect.objectContaining({ enabled: true, hoursFrom: '07:00', languages: ['en'] }),
    ]);
    expect(state.patches[0]).not.toHaveProperty('handoff');
    expect(await screen.findByText('The receptionist is answering calls.')).toBeInTheDocument();
  });

  it('checks the hours, languages and greeting before sending', async () => {
    const user = userEvent.setup();
    const { api, state } = aiApi();
    await renderPreview(<AiCallsPage />, {
      role: 'owner',
      path: '/admin/ai-calls?tab=settings',
      api,
    });
    await user.clear(await screen.findByLabelText('Answers until'));
    await user.type(screen.getByLabelText('Answers until'), '05:00');
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a start time before the end time.');
    await user.clear(screen.getByLabelText('Answers until'));
    await user.type(screen.getByLabelText('Answers until'), '22:00');
    await user.click(screen.getByRole('checkbox', { name: 'English' }));
    await user.click(screen.getByRole('checkbox', { name: 'Hindi' }));
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Pick at least one language.');
    await user.click(screen.getByRole('checkbox', { name: 'Hindi' }));
    await user.clear(screen.getByLabelText('Greeting'));
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a greeting.');
    expect(state.patches).toEqual([]);
    expect(screen.queryByRole('button', { name: /test call/ })).not.toBeInTheDocument();
  });
});

describe('AI calls route', () => {
  it.each(['owner', 'admin'] as const)(
    'opens for the %s with the preview flag off',
    async (role) => {
      vi.stubEnv('DEV', false);
      vi.stubEnv('VITE_PREVIEW_PAGES', '');
      mockFetch(asRole(role));
      renderApp('/admin/ai-calls');
      expect(
        await screen.findByRole('heading', { level: 1, name: 'AI calls' }),
      ).toBeInTheDocument();
      expect(screen.getAllByRole('link', { name: 'AI calls' }).length).toBeGreaterThan(0);
      vi.unstubAllEnvs();
    },
  );

  it.each(['trainer', 'member'] as const)('sends a %s back to their own home', async (role) => {
    mockFetch(asRole(role));
    const router = renderApp('/admin/ai-calls');
    await screen.findByRole('navigation', { name: 'Primary' });
    expect(router.state.location.pathname).toBe(
      role === 'trainer' ? '/trainer/overview' : '/member/home',
    );
  });
});
