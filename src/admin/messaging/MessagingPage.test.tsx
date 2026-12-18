import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetPreviewStores } from '../../preview/store';
import { expectNoOutreach, renderPreview } from '../../preview/testing';
import { asRole, mockFetch, renderApp } from '../../test/render';
import { DEMO_MESSAGING, EVENT_KEYS } from './demoData';
import MessagingPage from './MessagingPage';

afterEach(() => {
  resetPreviewStores();
  vi.unstubAllGlobals();
});

const section = (name: string) => within(screen.getByRole('region', { name }));

describe('Messaging page', () => {
  it('shows both channels as not connected, with the sample tag', async () => {
    const { fetchMock } = await renderPreview(<MessagingPage />, { role: 'owner' });
    expect(screen.getByRole('heading', { level: 1, name: 'Messaging' })).toBeInTheDocument();
    expect(screen.getByText('Sample data')).toBeInTheDocument();
    const channels = section('Channels');
    expect(channels.getByText('Not connected: no provider chosen')).toBeInTheDocument();
    expect(channels.getByText('Not connected')).toBeInTheDocument();
    expectNoOutreach(fetchMock);
  });

  it('lists the nine events with In-app and Push in words and a local WhatsApp switch', async () => {
    const user = userEvent.setup();
    await renderPreview(<MessagingPage />, { role: 'owner' });
    const table = within(screen.getByRole('table'));
    expect(table.getAllByRole('row')).toHaveLength(EVENT_KEYS.length + 1);
    const shift = within(table.getByRole('rowheader', { name: 'Shift changed' }).closest('tr')!);
    expect(shift.getAllByText('On')).toHaveLength(2);
    const absence = within(
      table.getByRole('rowheader', { name: 'Absence, to the member' }).closest('tr')!,
    );
    expect(absence.getAllByText('Planned')).toHaveLength(2);
    const sw = shift.getByRole('switch', { name: 'WhatsApp for Shift changed' });
    expect(sw).not.toBeChecked();
    expect(shift.getByText('Off')).toBeInTheDocument();
    await user.click(sw);
    expect(sw).toBeChecked();
    expect(shift.getAllByText('On')).toHaveLength(3);
    const other = within(table.getByRole('rowheader', { name: 'Request approved' }).closest('tr')!);
    expect(other.getByRole('switch')).not.toBeChecked();
  });

  it('shows an English and a Hindi draft for every event, marked as needing approval', async () => {
    await renderPreview(<MessagingPage />, { role: 'owner' });
    const templates = section('Message templates');
    expect(templates.getByText('Draft, needs provider approval')).toBeInTheDocument();
    expect(
      templates.getByText('Hi {{name}}, your shift on {{day}} is now {{shift}}. BOSS Fitness'),
    ).toBeInTheDocument();
    expect(templates.getAllByRole('listitem')).toHaveLength(EVENT_KEYS.length);
    expect(DEMO_MESSAGING.templates.every((x) => x.en && x.hi)).toBe(true);
  });

  it('says 0 of 5 opted in and has an empty delivery log with no fake rows', async () => {
    await renderPreview(<MessagingPage />, { role: 'owner' });
    expect(section('Trainer opt-in').getByText('Trainers opted in: 0 of 5.')).toBeInTheDocument();
    expect(
      section('Trainer opt-in').getByText('Opt-in comes with the provider.'),
    ).toBeInTheDocument();
    const log = section('Delivery log');
    expect(log.getByText('Nothing has been sent: no provider is connected.')).toBeInTheDocument();
    expect(log.queryByRole('table')).not.toBeInTheDocument();
  });

  it('opens the Not sent sheet for Send test message and changes nothing', async () => {
    const user = userEvent.setup();
    const { fetchMock } = await renderPreview(<MessagingPage />, { role: 'owner' });
    await user.click(screen.getByRole('button', { name: 'Send test message' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Not sent' }));
    expect(dialog.getByText(/send a test message/)).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Close' }));
    expectNoOutreach(fetchMock);
  });
});

describe('Messaging route', () => {
  it('opens for the owner', async () => {
    mockFetch(asRole('owner'));
    renderApp('/admin/messaging');
    expect(await screen.findByRole('heading', { level: 1, name: 'Messaging' })).toBeInTheDocument();
  });

  it.each(['admin', 'trainer', 'member'] as const)(
    'sends a %s back to their own home',
    async (role) => {
      mockFetch(asRole(role));
      const router = renderApp('/admin/messaging');
      await screen.findByRole('navigation', { name: 'Primary' });
      expect(router.state.location.pathname).not.toBe('/admin/messaging');
      expect(screen.queryByRole('heading', { name: 'Messaging' })).not.toBeInTheDocument();
    },
  );
});
