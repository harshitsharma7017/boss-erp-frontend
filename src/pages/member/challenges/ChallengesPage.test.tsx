import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Flame } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '../../../test/render';
import '../../../i18n';
import { addDays, todayIst } from '../../../lib/dates';
import ChallengesPage from './ChallengesPage';
import { demoChallenges, type Challenge } from './demoData';

describe('ChallengesPage', () => {
  it('shows Active first, with a gold progress bar, counts and days left', async () => {
    renderWithProviders(<ChallengesPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Challenges' })).toBeInTheDocument();
    expect(screen.getByText('Sample data')).toBeInTheDocument();
    const tabs = screen.getByRole('tablist', { name: 'Challenge status' });
    expect(
      within(tabs)
        .getAllByRole('tab')
        .map((x) => x.textContent),
    ).toEqual(['Active', 'Upcoming', 'Completed']);
    expect(within(tabs).getByRole('tab', { name: 'Active' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    const panel = screen.getByRole('tabpanel');
    expect(within(panel).getAllByRole('heading', { level: 2 })).toHaveLength(4);
    const bar = within(panel).getByRole('progressbar', { name: 'Burn 20,000 calories' });
    expect(bar).toHaveAttribute('aria-valuemin', '0');
    expect(bar).toHaveAttribute('aria-valuemax', '20000');
    expect(bar).toHaveAttribute('aria-valuenow', '15230');
    expect(bar).toHaveAttribute('aria-valuetext', '15,230 of 20,000 kcal');
    expect(within(panel).getByText('15,230 / 20,000')).toBeInTheDocument();
    expect(within(panel).getByText('5 days left')).toBeInTheDocument();
    expect(within(panel).getByText('1 day left')).toBeInTheDocument();
    // Nothing here fakes an action.
    expect(within(panel).queryByRole('button')).not.toBeInTheDocument();
    expect(within(panel).queryByRole('link')).not.toBeInTheDocument();
  });

  it('the tabs switch lists: Upcoming has no progress, Completed has a full bar and a date', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ChallengesPage />);
    await user.click(screen.getByRole('tab', { name: 'Upcoming' }));
    let panel = screen.getByRole('tabpanel');
    expect(screen.getByRole('tab', { name: 'Upcoming' })).toHaveAttribute('aria-selected', 'true');
    expect(within(panel).getAllByRole('heading', { level: 2 })).toHaveLength(2);
    expect(within(panel).getByText('Run 50 km')).toBeInTheDocument();
    expect(within(panel).getByText('Starts in 3 days')).toBeInTheDocument();
    expect(within(panel).queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.queryByText('Burn 20,000 calories')).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Completed' }));
    panel = screen.getByRole('tabpanel');
    expect(within(panel).getAllByRole('heading', { level: 2 })).toHaveLength(2);
    const bar = within(panel).getByRole('progressbar', { name: 'Burn 15,000 calories' });
    expect(bar).toHaveAttribute('aria-valuenow', '15000'); // capped at the target
    expect(bar).toHaveAttribute('aria-valuemax', '15000');
    expect(within(panel).getByText('15,000 / 15,000')).toBeInTheDocument();
    expect(within(panel).getAllByText(/^Completed on /)).toHaveLength(2);
  });

  it('arrow keys move between tabs', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ChallengesPage />);
    screen.getByRole('tab', { name: 'Active' }).focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Upcoming' })).toHaveAttribute('aria-selected', 'true');
  });

  it('a tab with no challenges shows its own empty state', async () => {
    const only = demoChallenges().filter((c) => c.status === 'active');
    const user = userEvent.setup();
    renderWithProviders(<ChallengesPage challenges={only} />);
    await user.click(screen.getByRole('tab', { name: 'Upcoming' }));
    expect(screen.getByText('No upcoming challenges yet.')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Completed' }));
    expect(screen.getByText('No completed challenges yet.')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('says "Ends today" on the last day', () => {
    const today = todayIst();
    const last: Challenge = {
      id: 'x',
      title: 'Last day',
      icon: Flame,
      status: 'active',
      unit: 'kcal',
      target: 100,
      current: 40,
      startsOn: addDays(today, -10),
      endsOn: today,
    };
    renderWithProviders(<ChallengesPage challenges={[last]} />);
    expect(screen.getByText('Ends today')).toBeInTheDocument();
  });
});

describe('demo fixture', () => {
  it('has about 4 active, 2 upcoming and 2 completed, with dates relative to the given day', () => {
    const list = demoChallenges('2026-12-14');
    const count = (s: string) => list.filter((c) => c.status === s).length;
    expect([count('active'), count('upcoming'), count('completed')]).toEqual([4, 2, 2]);
    expect(list.find((c) => c.id === 'burn-20000')?.endsOn).toBe('2026-12-19');
    for (const c of list.filter((x) => x.status === 'completed'))
      expect(c.current).toBeGreaterThanOrEqual(c.target);
  });
});
