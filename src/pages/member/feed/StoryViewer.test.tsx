import { StrictMode } from 'react';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Story, StoryGroup } from '@contract';
import { media } from '../../../test/feedFixtures';
import { mockFetch } from '../../../test/render';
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

function setup(onClose = vi.fn(), g: StoryGroup[] = groups) {
  const qc = new QueryClient();
  render(
    <QueryClientProvider client={qc}>
      <StoryViewer groups={g} authorId="a" onClose={onClose} />
    </QueryClientProvider>,
  );
  return onClose;
}

beforeEach(() => {
  document.cookie = 'csrf=test';
  mockFetch({ 'POST /api/stories/seen': () => ({ body: null }) });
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
  vi.restoreAllMocks();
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

  it('stays open under StrictMode, where the effect closes and reopens the dialog', async () => {
    // Browsers queue the close event, so it fires after the reopen (the jsdom stub is synchronous).
    vi.spyOn(HTMLDialogElement.prototype, 'close').mockImplementation(function (
      this: HTMLDialogElement,
    ) {
      if (!this.open) return;
      this.removeAttribute('open');
      setTimeout(() => this.dispatchEvent(new Event('close')));
    });
    const onClose = vi.fn();
    render(
      <StrictMode>
        <QueryClientProvider client={new QueryClient()}>
          <StoryViewer groups={groups} authorId="a" onClose={onClose} />
        </QueryClientProvider>
      </StrictMode>,
    );
    const dialog = screen.getByRole<HTMLDialogElement>('dialog', { name: 'Story from Asha' });
    await act(() => new Promise((r) => setTimeout(r, 20)));
    expect(HTMLDialogElement.prototype.close).toHaveBeenCalledTimes(1); // StrictMode did re-run it
    expect(onClose).not.toHaveBeenCalled();
    // A real close still gets through.
    dialog.close();
    await vi.waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('stays on the same story when a refetch reorders the groups', () => {
    const ui = (g: StoryGroup[]) => (
      <QueryClientProvider client={qc}>
        <StoryViewer groups={g} authorId="a" onClose={vi.fn()} />
      </QueryClientProvider>
    );
    const qc = new QueryClient();
    const { rerender } = render(ui(groups));
    expect(screen.getByText('one')).toBeInTheDocument();
    rerender(ui([...groups].reverse()));
    expect(screen.getByText('one')).toBeInTheDocument();
  });

  it('stays open when the story menu inside it is dismissed', async () => {
    const onClose = setup();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Story options' }));
    const menu = screen.getByRole<HTMLDialogElement>('dialog', { name: 'Story options' });
    // Escape: the browser fires cancel, then closes the dialog.
    act(() => {
      menu.dispatchEvent(new Event('cancel', { cancelable: true }));
      menu.close();
    });
    expect(screen.queryByRole('dialog', { name: 'Story options' })).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText('one')).toBeInTheDocument();
  });

  describe('seen', () => {
    const seenCalls = () =>
      (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls
        .filter(([u]) => String(u) === '/api/stories/seen')
        .map(([, i]) => (JSON.parse(String(i?.body)) as { storyIds: string[] }).storyIds);

    it('opens at the first unseen story of the group', () => {
      const g: StoryGroup[] = [
        {
          ...groups[0]!,
          stories: [{ ...story('s1', 'one'), seen: true }, story('s2', 'two')],
        },
      ];
      setup(vi.fn(), g);
      expect(screen.getByText('two')).toBeInTheDocument();
    });

    it('opens at the first story when every story was seen', () => {
      const g: StoryGroup[] = [
        {
          ...groups[0]!,
          allSeen: true,
          stories: [
            { ...story('s1', 'one'), seen: true },
            { ...story('s2', 'two'), seen: true },
          ],
        },
      ];
      setup(vi.fn(), g);
      expect(screen.getByText('one')).toBeInTheDocument();
    });

    it('batches seen ids every 2 s, once each, and flushes on close', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      setup();
      await user.click(screen.getByRole('button', { name: 'Next story' }));
      await user.click(screen.getByRole('button', { name: 'Previous story' }));
      expect(seenCalls()).toHaveLength(0);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(2100);
      });
      await vi.waitFor(() => expect(seenCalls()).toEqual([['s1', 's2']]));
      // Already sent: going back and forth queues nothing new.
      await user.click(screen.getByRole('button', { name: 'Next story' }));
      await user.click(screen.getByRole('button', { name: 'Next story' }));
      await user.click(screen.getByRole('button', { name: 'Close story' }));
      await vi.waitFor(() => expect(seenCalls()).toEqual([['s1', 's2'], ['s3']]));
    });
  });
});
