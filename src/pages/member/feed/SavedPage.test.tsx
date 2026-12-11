import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';
import type { Post } from '@contract';
import { makePost } from '../../../test/feedFixtures';
import { mockFetch, renderWithProviders } from '../../../test/render';
import { SavedPage } from './SavedPage';

const saved = (n: number, from = 0) =>
  Array.from({ length: n }, (_, i) => ({
    ...makePost({
      id: `p${from + i}`,
      savedByMe: true,
      author: { id: 'u', firstName: `Kabir${from + i}`, role: 'member' },
    }),
    savedAt: '2026-12-10T10:00:00.000Z',
  })) as (Post & { savedAt: string })[];

function renderSaved() {
  return renderWithProviders(
    <Routes>
      <Route path="/member/saved" element={<SavedPage />} />
      <Route path="/member/feed/posts/:id" element={<p>detail page</p>} />
      <Route path="/member/feed" element={<p>feed home</p>} />
    </Routes>,
    '/member/saved',
  );
}

describe('SavedPage', () => {
  it('shows a grid of thumbnails with alt text and opens the post', async () => {
    mockFetch({ 'GET /api/saved': () => ({ body: { posts: saved(4), nextCursor: null } }) });
    const user = userEvent.setup();
    renderSaved();
    const list = await screen.findByRole('list', { name: 'Saved posts' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(4);
    const img = within(items[0]!).getByRole('img', { name: 'Open saved post by Kabir0' });
    expect(img).toHaveAttribute('src', '/media/u/post/m1/thumb.webp');
    expect(img).toHaveAttribute('width', '400');
    await user.click(within(items[0]!).getByRole('link'));
    expect(await screen.findByText('detail page')).toBeInTheDocument();
  });

  it('empty state explains how to save', async () => {
    mockFetch({ 'GET /api/saved': () => ({ body: { posts: [], nextCursor: null } }) });
    renderSaved();
    expect(
      await screen.findByText('Tap the bookmark on a post to keep it here.'),
    ).toBeInTheDocument();
  });

  it('loads the next page on request', async () => {
    mockFetch({
      'GET /api/saved': () => ({ body: { posts: saved(3), nextCursor: 'c2' } }),
      'GET /api/saved?cursor=c2': () => ({ body: { posts: saved(2, 3), nextCursor: null } }),
    });
    const user = userEvent.setup();
    renderSaved();
    await screen.findByRole('list', { name: 'Saved posts' });
    await user.click(screen.getByRole('button', { name: 'more' }));
    expect(await screen.findAllByRole('listitem')).toHaveLength(5);
  });

  it('error state with retry, and a loading skeleton first', async () => {
    let fail = true;
    mockFetch({
      'GET /api/saved': () =>
        fail
          ? { status: 500, body: { error: { code: 'internal' } } }
          : { body: { posts: saved(1), nextCursor: null } },
    });
    const user = userEvent.setup();
    renderSaved();
    expect(screen.getByRole('status', { name: 'Loading posts' })).toBeInTheDocument();
    expect(await screen.findByText('Could not load the feed.')).toBeInTheDocument();
    fail = false;
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('list', { name: 'Saved posts' })).toBeInTheDocument();
  });
});
