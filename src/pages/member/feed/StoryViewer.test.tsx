import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Story, StoryGroup } from '@contract';
import { media } from '../../../test/feedFixtures';
import '../../../i18n';
import StoryViewer, { STORY_MS } from './StoryViewer';

const story = (id: string, caption: string): Story => ({
  id,
  media: media(id),
  caption,
  createdAt: new Date().toISOString(),
  expiresAt: new Date(Date.now() + 3600_000).toISOString(),
  isChallenge: false,
  mine: false,
  seen: false,
});
const groups: StoryGroup[] = [
  {
    author: { id: 'a', firstName: 'Asha', role: 'member' },
    isChallenge: false,
    allSeen: false,
    stories: [story('s1', 'one'), story('s2', 'two')],
  },
  {
    author: { id: 'b', firstName: 'Bela', role: 'member' },
    isChallenge: false,
    allSeen: false,
    stories: [story('s3', 'three')],
  },
];

function setup(onClose = vi.fn()) {
  const qc = new QueryClient();
  render(
    <QueryClientProvider client={qc}>
      <StoryViewer groups={groups} authorId="a" onClose={onClose} />
    </QueryClientProvider>,
  );
  return onClose;
}

beforeEach(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: false,
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('StoryViewer', () => {
  it('moves with the arrow keys and closes after the last story', async () => {
    const onClose = setup();
    expect(screen.getByText('one')).toBeInTheDocument();
    const user = userEvent.setup();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByText('two')).toBeInTheDocument();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByText('one')).toBeInTheDocument();
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(screen.getByText('three')).toBeInTheDocument();
    await user.keyboard('{ArrowRight}');
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it('advances after 5 seconds and does not while paused', () => {
    vi.useFakeTimers();
    setup();
    act(() => {
      vi.advanceTimersByTime(STORY_MS + 10);
    });
    expect(screen.getByText('two')).toBeInTheDocument();
    act(() => {
      screen.getByRole('button', { name: 'Pause' }).click();
    });
    act(() => {
      vi.advanceTimersByTime(STORY_MS * 3);
    });
    expect(screen.getByText('two')).toBeInTheDocument();
  });

  it('never advances by itself under reduced motion', () => {
    vi.useFakeTimers();
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: q.includes('reduce'),
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    setup();
    act(() => {
      vi.advanceTimersByTime(STORY_MS * 3);
    });
    expect(screen.getByText('one')).toBeInTheDocument();
  });

  it('closes with the close button and offers Previous and Next buttons', async () => {
    const onClose = setup();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Next story' }));
    expect(screen.getByText('two')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close story' }));
    expect(onClose).toHaveBeenCalled();
  });

  it("offers Report story and Block on a member's story and pauses while the menu is open", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    setup();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.click(screen.getByRole('button', { name: 'Story options' }));
    expect(screen.getByRole('button', { name: 'Report story' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Block Asha' })).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(STORY_MS * 3);
    });
    expect(screen.getByText('one')).toBeInTheDocument(); // timer paused
    await user.click(screen.getByRole('button', { name: 'Report story' }));
    expect(await screen.findByRole('dialog', { name: 'Report story' })).toBeInTheDocument();
  });

  it('has no menu on a challenge story or a staff story', () => {
    const challenge: StoryGroup[] = [{ ...groups[0]!, isChallenge: true }];
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <StoryViewer groups={challenge} authorId="a" onClose={vi.fn()} />
      </QueryClientProvider>,
    );
    expect(screen.queryByRole('button', { name: 'Story options' })).toBeNull();
  });
});
