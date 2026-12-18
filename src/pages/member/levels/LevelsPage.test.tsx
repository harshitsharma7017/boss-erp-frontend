import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatDate, todayIst } from '../../../lib/dates';
import { resetPreviewStores } from '../../../preview/store';
import { expectNoOutreach, renderPreview } from '../../../preview/testing';
import { DEMO_LEVELS, eventDate } from './demoData';
import LevelsPage from './LevelsPage';
import XpLinkCard from './XpLinkCard';

afterEach(() => {
  resetPreviewStores();
  vi.unstubAllGlobals();
});

const board = () => within(screen.getByRole('region', { name: 'Leaderboard' }));

describe('Member levels', () => {
  it('shows the notice, the level, the XP rules and the recent XP', async () => {
    const { fetchMock } = await renderPreview(<LevelsPage />, { role: 'member' });
    expect(screen.getByRole('heading', { level: 1, name: 'Levels' })).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent('Preview');
    expect(screen.getByRole('heading', { name: 'Level 7' })).toBeInTheDocument();
    expect(screen.getByText('2,340 XP')).toBeInTheDocument();
    expect(screen.getAllByText('660 XP to Level 8').length).toBeGreaterThan(0);
    expect(screen.getByRole('progressbar', { name: 'XP progress' })).toHaveAttribute(
      'aria-valuenow',
      '2340',
    );
    const rules = within(screen.getByRole('region', { name: 'How you earn XP' }));
    expect(rules.getAllByRole('listitem')).toHaveLength(DEMO_LEVELS.rules.length);
    expect(rules.getByText('Each meal logged (up to 3 a day)')).toBeInTheDocument();
    const recent = within(screen.getByRole('region', { name: 'Recent XP' }));
    expect(recent.getAllByRole('listitem')).toHaveLength(DEMO_LEVELS.recent.length);
    expect(recent.getByText('Badge: Protein pro')).toBeInTheDocument();
    const badgeEvent = DEMO_LEVELS.recent.find((e) => e.reason === 'badge')!;
    expect(
      recent.getByText(formatDate(eventDate(badgeEvent, todayIst()), 'en')),
    ).toBeInTheDocument();
    expectNoOutreach(fetchMock);
  });

  it('puts the member at rank 2, marked in words, and switches boards', async () => {
    const user = userEvent.setup();
    const { fetchMock } = await renderPreview(<LevelsPage />, {
      role: 'member',
      firstName: 'Neel',
    });
    let rows = board().getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('Kabir');
    expect(rows[1]).toHaveTextContent('Neel');
    expect(rows[1]).toHaveTextContent('You');
    expect(rows[1]).toHaveTextContent('1,100 XP');
    await user.click(board().getByRole('tab', { name: 'All time' }));
    rows = board().getAllByRole('listitem');
    expect(rows[1]).toHaveTextContent('Neel');
    expect(rows[1]).toHaveTextContent('Level 7');
    expect(board().getByText(/turned off gym ranking/)).toBeInTheDocument();
    // First names and XP only: no phone numbers or emails.
    expect(document.body.textContent).not.toMatch(/\d{5} ?\d{5}|@/);
    expectNoOutreach(fetchMock);
  });

  it('marks the existing row when the first name is already on the board', async () => {
    await renderPreview(<LevelsPage />, { role: 'member', firstName: 'Aarav' });
    const rows = board().getAllByRole('listitem');
    expect(rows).toHaveLength(DEMO_LEVELS.leaderboard.month.length);
    expect(rows[1]).toHaveTextContent('Aarav');
    expect(board().getAllByText('You')).toHaveLength(1);
  });

  it('renders the Profile link card', async () => {
    await renderPreview(<XpLinkCard />, { role: 'member' });
    const link = await screen.findByRole('link', { name: /Level 7 · 2,340 XP/ });
    expect(link).toHaveAttribute('href', '/member/levels');
  });
});
