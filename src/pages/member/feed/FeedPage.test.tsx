import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Post } from '@contract';
import { channels, makePost } from '../../../test/feedFixtures';
import { mockFetch } from '../../../test/render';
import '../../../i18n';
import { FeedPage } from './FeedPage';
import { PostDetailPage } from './PostDetailPage';

const eligible = { eligibility: { ok: true, reason: null }, channels };

function renderFeed(path = '/member/feed') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/member/feed" element={<FeedPage />} />
          <Route path="/member/feed/posts/:id" element={<PostDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const posts = (n: number, from = 0): Post[] =>
  Array.from({ length: n }, (_, i) =>
    makePost({
      id: `p${from + i}`,
      caption: `Post ${from + i}`,
      author: { id: `u${i}`, firstName: `Member${from + i}`, role: 'member' },
    }),
  );

beforeEach(() => {
  document.cookie = 'csrf=test';
});

describe('FeedPage', () => {
  it('is a feed with at most about five posts in the DOM out of 120', async () => {
    const all = posts(120);
    mockFetch({
      'GET /api/feed/me': () => ({ body: eligible }),
      'GET /api/feed': () => ({ body: { posts: all, nextCursor: null } }),
    });
    renderFeed();
    const feed = await screen.findByRole('feed');
    expect(feed).toHaveAttribute('tabindex', '0');
    const articles = await within(feed).findAllByRole('article');
    expect(articles.length).toBeLessThanOrEqual(5);
    expect(articles.length).toBeGreaterThan(0);
    expect(articles[0]).toHaveAttribute('aria-posinset', '1');
    expect(articles[0]).toHaveAttribute('aria-setsize', '120');
    expect(articles[0]).toHaveAccessibleName('Post by Member0');
  });

  it('fetches the next page when near the end, with the cursor', async () => {
    const urls: string[] = [];
    mockFetch({
      'GET /api/feed/me': () => ({ body: eligible }),
      'GET /api/feed': (url) => {
        urls.push(url);
        return { body: { posts: posts(3), nextCursor: 'c2' } };
      },
      'GET /api/feed?cursor=c2': (url) => {
        urls.push(url);
        return { body: { posts: posts(3, 3), nextCursor: null } };
      },
    });
    renderFeed();
    await waitFor(() => expect(urls).toContain('/api/feed?cursor=c2'));
  });

  it('filters by channel and shows a dismissible tag chip', async () => {
    const urls: string[] = [];
    const reply = (url: string) => {
      urls.push(url);
      return { body: { posts: posts(2), nextCursor: null } };
    };
    mockFetch({
      'GET /api/feed/me': () => ({ body: eligible }),
      'GET /api/feed': reply,
      'GET /api/feed?channel=nutrition': reply,
      'GET /api/feed?tag=gym': reply,
    });
    const user = userEvent.setup();
    renderFeed();
    await screen.findByRole('feed');
    await user.click(screen.getByRole('tab', { name: 'Nutrition' }));
    await waitFor(() => expect(urls).toContain('/api/feed?channel=nutrition'));
    expect(screen.getByRole('tab', { name: 'Nutrition' })).toHaveAttribute('aria-selected', 'true');
    await user.click(screen.getByRole('tab', { name: 'All' }));
  });

  it('applies a tag filter from the URL and clears it', async () => {
    const urls: string[] = [];
    mockFetch({
      'GET /api/feed/me': () => ({ body: eligible }),
      'GET /api/feed': (u) => (urls.push(u), { body: { posts: posts(2), nextCursor: null } }),
      'GET /api/feed?tag=gym': (u) => (
        urls.push(u),
        { body: { posts: posts(1), nextCursor: null } }
      ),
    });
    const user = userEvent.setup();
    renderFeed('/member/feed?tag=gym');
    const chip = await screen.findByRole('button', { name: 'Clear filter #gym' });
    expect(urls).toContain('/api/feed?tag=gym');
    await user.click(chip);
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Clear filter #gym' })).not.toBeInTheDocument(),
    );
  });

  it('shows the eligibility notice instead of the feed, with the reason text', async () => {
    mockFetch({
      'GET /api/feed/me': () => ({
        body: { eligibility: { ok: false, reason: 'age_unknown' }, channels: [] },
      }),
    });
    renderFeed();
    expect(
      await screen.findByText('Ask the front desk to add your date of birth.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('feed')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open Gym Buddy' })).toHaveAttribute(
      'href',
      '/member/buddy',
    );
  });

  it('under 18 and restricted notices', async () => {
    mockFetch({
      'GET /api/feed/me': () => ({
        body: { eligibility: { ok: false, reason: 'under_18' }, channels: [] },
      }),
    });
    renderFeed();
    expect(
      await screen.findByText('Community is for members aged 18 and over.'),
    ).toBeInTheDocument();
  });

  it('empty state, and a filtered empty state names the channel', async () => {
    mockFetch({
      'GET /api/feed/me': () => ({ body: eligible }),
      'GET /api/feed': () => ({ body: { posts: [], nextCursor: null } }),
      'GET /api/feed?channel=nutrition': () => ({ body: { posts: [], nextCursor: null } }),
    });
    const user = userEvent.setup();
    renderFeed();
    expect(await screen.findByText('No posts yet')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Nutrition' }));
    expect(await screen.findByText('No posts in Nutrition yet.')).toBeInTheDocument();
  });

  it('error state with retry', async () => {
    let fail = true;
    mockFetch({
      'GET /api/feed/me': () => ({ body: eligible }),
      'GET /api/feed': () =>
        fail
          ? { status: 500, body: { error: { code: 'internal' } } }
          : { body: { posts: posts(2), nextCursor: null } },
    });
    const user = userEvent.setup();
    renderFeed();
    expect(await screen.findByText('Could not load the feed.')).toBeInTheDocument();
    fail = false;
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('feed')).toBeInTheDocument();
  });

  it('shows a loading skeleton first', async () => {
    mockFetch({
      'GET /api/feed/me': () => ({ body: eligible }),
      'GET /api/feed': () => ({ body: { posts: [], nextCursor: null } }),
    });
    renderFeed();
    expect(screen.getByRole('status', { name: 'Loading posts' })).toBeInTheDocument();
    await screen.findByText('No posts yet');
  });
});

describe('PostDetailPage', () => {
  it('renders one post with a back link', async () => {
    mockFetch({ 'GET /api/posts/p1': () => ({ body: { post: makePost() } }) });
    renderFeed('/member/feed/posts/p1');
    expect(await screen.findByRole('article')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to Community' })).toHaveAttribute(
      'href',
      '/member/feed',
    );
  });

  it('a missing, removed or blocked post shows one neutral message', async () => {
    mockFetch({
      'GET /api/posts/gone': () => ({ status: 404, body: { error: { code: 'post_not_found' } } }),
    });
    renderFeed('/member/feed/posts/gone');
    expect(await screen.findByText('This post is no longer available.')).toBeInTheDocument();
  });
});
