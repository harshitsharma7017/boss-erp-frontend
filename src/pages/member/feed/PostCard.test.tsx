import { useQuery } from '@tanstack/react-query';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Post } from '@contract';
import { api } from '../../../lib/api';
import { makePost } from '../../../test/feedFixtures';
import { mockFetch, renderWithProviders } from '../../../test/render';
import { PostCard } from './PostCard';
import { postKey } from './feedQueries';

/** Feeds the card from the query cache, the way the feed does, so optimistic updates re-render it. */
function Host({ id = 'p1' }: { id?: string }) {
  const q = useQuery({ queryKey: postKey(id), queryFn: () => api<{ post: Post }>(`/posts/${id}`) });
  return q.data ? <PostCard post={q.data.post} priority /> : null;
}

let state: Post;
let likeStatus = 200;
beforeEach(() => {
  document.cookie = 'csrf=test';
  state = makePost();
  likeStatus = 200;
});
afterEach(() => vi.unstubAllGlobals());

function handlers() {
  return {
    'GET /api/posts/p1': () => ({ body: { post: state } }),
    'POST /api/posts/p1/like': () => {
      if (likeStatus !== 200) return { status: likeStatus, body: { error: { code: 'internal' } } };
      state = { ...state, likedByMe: true, likeCount: state.likeCount + 1 };
      return { body: { liked: true, likeCount: state.likeCount } };
    },
    'DELETE /api/posts/p1/like': () => {
      state = { ...state, likedByMe: false, likeCount: state.likeCount - 1 };
      return { body: { liked: false, likeCount: state.likeCount } };
    },
    'POST /api/posts/p1/save': () => ({ body: { saved: true } }),
    'DELETE /api/posts/p1': () => ({ body: null }),
    'POST /api/blocks': () => ({ status: 201, body: {} }),
  };
}

describe('PostCard', () => {
  it('shows the author first name and likes, with no channel badge or contact details', async () => {
    mockFetch(handlers());
    renderWithProviders(<Host />);
    expect(await screen.findByText('Kabir')).toBeInTheDocument();
    expect(screen.queryByText('General')).not.toBeInTheDocument();
    expect(screen.getByText('3 likes')).toBeInTheDocument();
    expect(screen.queryByText('Staff')).not.toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/@|\+91|\d{10}/);
  });

  it('labels staff authors', async () => {
    state = makePost({ author: { id: 'o', firstName: 'Boss', role: 'owner' } });
    mockFetch(handlers());
    renderWithProviders(<Host />);
    expect(await screen.findByText('Staff')).toBeInTheDocument();
    // staff posts have no overflow menu
    expect(screen.queryByRole('button', { name: 'More options' })).not.toBeInTheDocument();
  });

  it('uses the caption as alt text, srcset medium+full, eager high priority for the first post', async () => {
    mockFetch(handlers());
    renderWithProviders(<Host />);
    const img = await screen.findByRole('img', { name: /Leg day done/ });
    expect(img).toHaveAttribute('loading', 'eager');
    expect(img).toHaveAttribute('fetchpriority', 'high');
    expect(img.getAttribute('srcset')).toContain('medium.webp 512w');
    expect(img.getAttribute('srcset')).toContain('full.webp 864w');
    expect(img).toHaveAttribute('width', '864');
    expect(img).toHaveAttribute('height', '1080');
  });

  it('falls back to "Photo by name" when there is no caption', async () => {
    state = makePost({ caption: '' });
    mockFetch(handlers());
    renderWithProviders(<Host />);
    expect(await screen.findByRole('img', { name: 'Photo by Kabir' })).toBeInTheDocument();
  });

  it('like button toggles optimistically and keeps the server count', async () => {
    const user = userEvent.setup();
    mockFetch(handlers());
    renderWithProviders(<Host />);
    const btn = await screen.findByRole('button', { name: 'Like' });
    expect(btn).toHaveAttribute('aria-pressed', 'false');
    await user.click(btn);
    expect(await screen.findByText('4 likes')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Unlike' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Unlike' }));
    expect(await screen.findByText('3 likes')).toBeInTheDocument();
  });

  it('double-tap on the photo toggles the like: up, then down (F-04)', async () => {
    const user = userEvent.setup();
    mockFetch(handlers());
    renderWithProviders(<Host />);
    const tap = await screen.findByTestId('media-tap');
    await user.dblClick(tap);
    expect(await screen.findByText('4 likes')).toBeInTheDocument();
    expect(screen.getByTestId('heart-burst')).toBeInTheDocument();
    await user.dblClick(tap);
    expect(await screen.findByText('3 likes')).toBeInTheDocument();
  });

  it('a single tap does nothing', async () => {
    const user = userEvent.setup();
    mockFetch(handlers());
    renderWithProviders(<Host />);
    await user.click(await screen.findByTestId('media-tap'));
    expect(screen.getByText('3 likes')).toBeInTheDocument();
    expect(screen.queryByTestId('heart-burst')).not.toBeInTheDocument();
  });

  it('skips the heart burst under reduced motion but still likes', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('prefers-reduced-motion'),
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    const user = userEvent.setup();
    mockFetch(handlers());
    renderWithProviders(<Host />);
    await user.dblClick(await screen.findByTestId('media-tap'));
    expect(await screen.findByText('4 likes')).toBeInTheDocument();
    expect(screen.queryByTestId('heart-burst')).not.toBeInTheDocument();
  });

  it('rolls the like back when the server fails', async () => {
    likeStatus = 500;
    const user = userEvent.setup();
    mockFetch(handlers());
    renderWithProviders(<Host />);
    await user.click(await screen.findByRole('button', { name: 'Like' }));
    await waitFor(() => expect(screen.getByText('3 likes')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Like' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('save toggles aria-pressed', async () => {
    const user = userEvent.setup();
    mockFetch(handlers());
    renderWithProviders(<Host />);
    await user.click(await screen.findByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('button', { name: 'Remove from saved' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('caption tags link to the tag filter and a long caption expands', async () => {
    state = makePost({ caption: `Push day #chest ${'word '.repeat(30)}` });
    const user = userEvent.setup();
    mockFetch(handlers());
    renderWithProviders(<Host />);
    expect(await screen.findByRole('link', { name: '#chest' })).toHaveAttribute(
      'href',
      '/member/feed?tag=chest',
    );
    const more = screen.getByRole('button', { name: 'more' });
    await user.click(more);
    expect(screen.getByRole('button', { name: 'less' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('marks 1 to N for the feed pattern', async () => {
    mockFetch(handlers());
    renderWithProviders(<PostCard post={makePost()} position={{ index: 2, total: 10 }} />);
    const article = await screen.findByRole('article');
    expect(article).toHaveAttribute('aria-posinset', '2');
    expect(article).toHaveAttribute('aria-setsize', '10');
  });
});

describe('PostMenu', () => {
  it('my post: delete after a confirmation', async () => {
    state = makePost({ mine: true, author: { id: 'me', firstName: 'Aarav', role: 'member' } });
    const user = userEvent.setup();
    const fetchMock = mockFetch(handlers());
    renderWithProviders(<Host />);
    await user.click(await screen.findByRole('button', { name: 'More options' }));
    await user.click(screen.getByRole('button', { name: 'Delete post' }));
    expect(
      screen.getByText('It disappears for everyone and cannot be undone.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          ([u, i]) => String(u) === '/api/posts/p1' && i?.method === 'DELETE',
        ),
      ).toBe(true),
    );
  });

  it("a member's post: block with confirmation, then refetch of feed data", async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch(handlers());
    const { queryClient } = renderWithProviders(<Host />);
    const spy = vi.spyOn(queryClient, 'invalidateQueries');
    await user.click(await screen.findByRole('button', { name: 'More options' }));
    await user.click(screen.getByRole('button', { name: 'Block Kabir' }));
    expect(
      screen.getByText(/won't see each other's posts, stories or Gym Buddy cards/),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Block' }));
    await waitFor(() => {
      const call = fetchMock.mock.calls.find(([u]) => String(u) === '/api/blocks');
      expect(call).toBeTruthy();
      expect(JSON.parse(String(call![1]!.body))).toEqual({ userId: 'u2' });
    });
    await waitFor(() => {
      const keys = spy.mock.calls.map((c) => JSON.stringify(c[0]?.queryKey));
      expect(keys).toEqual(
        expect.arrayContaining([
          '["feed","list"]',
          '["stories"]',
          '["saved"]',
          '["buddy"]',
          '["notifications"]',
        ]),
      );
    });
  });

  it("a member's post: Report post opens the report sheet with feed context", async () => {
    const user = userEvent.setup();
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    };
    const fetchMock = mockFetch({
      ...handlers(),
      'POST /api/reports': () => ({ status: 201, body: { reportId: 'r', blocked: false } }),
    });
    renderWithProviders(<Host />);
    await user.click(await screen.findByRole('button', { name: 'More options' }));
    await user.click(screen.getByRole('button', { name: 'Report post' }));
    await user.click(await screen.findByRole('radio', { name: 'Spam' }));
    await user.click(screen.getByRole('button', { name: 'Send report' }));
    await screen.findByText("Thanks. We'll review it. You won't see it again.");
    const call = fetchMock.mock.calls.find(([u]) => String(u) === '/api/reports');
    expect(JSON.parse(String(call![1]!.body))).toMatchObject({
      targetType: 'post',
      targetId: 'p1',
      context: 'feed',
    });
  });

  it('my own post has no Report item', async () => {
    state = makePost({ mine: true, author: { id: 'me', firstName: 'Aarav', role: 'member' } });
    mockFetch(handlers());
    renderWithProviders(<Host />);
    await userEvent.click(await screen.findByRole('button', { name: 'More options' }));
    expect(screen.queryByRole('button', { name: 'Report post' })).toBeNull();
  });
});
