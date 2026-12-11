import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Comment } from '@contract';
import { makePost } from '../../../../test/feedFixtures';
import { mockFetch, renderWithProviders } from '../../../../test/render';
import CommentsSheet from './CommentsSheet';
import { PostCard } from '../PostCard';

const comment = (id: string, over: Partial<Comment> = {}): Comment => ({
  id,
  postId: 'p1',
  parentId: null,
  author: { id: 'u2', firstName: 'Kabir', role: 'member' },
  body: `body ${id}`,
  createdAt: new Date(Date.now() - 3600_000).toISOString(),
  mine: false,
  canDelete: false,
  replyCount: 0,
  ...over,
});

const root = comment('c1', { replyCount: 1 });
const reply = comment('c2', {
  parentId: 'c1',
  author: { id: 'u3', firstName: 'Diya', role: 'member' },
});

beforeEach(() => {
  document.cookie = 'csrf=test';
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
});
afterEach(() => vi.unstubAllGlobals());

const base = (comments: Comment[] = [root]) => ({
  'GET /api/posts/p1': () => ({ body: { post: makePost({ commentCount: 2 }) } }),
  'GET /api/posts/p1/comments': () => ({ body: { comments, nextCursor: null } }),
  'GET /api/posts/p1/comments/c1/replies': () => ({
    body: { comments: [reply], nextCursor: null },
  }),
});

const open = () => renderWithProviders(<CommentsSheet postId="p1" open onClose={() => {}} />);

describe('CommentsSheet', () => {
  it('lists comments, expands replies, and focuses the heading', async () => {
    mockFetch(base());
    open();
    const article = await screen.findByRole('article', { name: 'Comment by Kabir' });
    expect(within(article).getByText('body c1')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Comments/ })).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'View 1 reply' }));
    expect(await screen.findByRole('article', { name: 'Comment by Diya' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Replies to Kabir' })).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/@|\+91|\d{10}/);
  });

  it('shows the empty state', async () => {
    mockFetch(base([]));
    open();
    expect(await screen.findByText(/No comments yet/)).toBeInTheDocument();
  });

  it('shows "no longer available" when the post is gone', async () => {
    mockFetch({
      ...base(),
      'GET /api/posts/p1/comments': () => ({
        status: 404,
        body: { error: { code: 'post_not_found' } },
      }),
    });
    open();
    expect(await screen.findByText('This post is no longer available.')).toBeInTheDocument();
  });

  it('shows a load error with Retry', async () => {
    mockFetch({
      ...base(),
      'GET /api/posts/p1/comments': () => ({ status: 500, body: { error: { code: 'internal' } } }),
    });
    open();
    expect(await screen.findByText('Could not load comments.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('replying to a reply sends the ROOT comment id and shows the chip', async () => {
    const f = mockFetch({
      ...base(),
      'POST /api/posts/p1/comments': (_u, init) => {
        const body = JSON.parse(String(init?.body)) as { parentId?: string };
        return {
          status: 201,
          body: {
            comment: comment('c3', {
              parentId: body.parentId ?? null,
              mine: true,
              canDelete: true,
              body: 'thanks',
            }),
            commentCount: 3,
          },
        };
      },
    });
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'View 1 reply' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Reply to Diya' }));
    expect(screen.getByText('Replying to Diya')).toBeInTheDocument();
    const box = screen.getByRole('textbox', { name: 'Write a comment' });
    expect(box).toHaveFocus();
    await userEvent.type(box, 'thanks');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByText('Comment posted')).toBeInTheDocument();
    const post = f.mock.calls.find(([, i]) => i?.method === 'POST');
    expect(JSON.parse(String(post?.[1]?.body))).toMatchObject({ body: 'thanks', parentId: 'c1' });
    expect(await screen.findByText('thanks')).toBeInTheDocument();
    expect(screen.queryByText('Replying to Diya')).not.toBeInTheDocument();
  });

  it('keeps a failed send with Retry that reuses the same clientId', async () => {
    let calls = 0;
    const f = mockFetch({
      ...base(),
      'POST /api/posts/p1/comments': () => {
        calls += 1;
        if (calls === 1) return { status: 503, body: { error: { code: 'internal' } } };
        return {
          status: 201,
          body: { comment: comment('c9', { mine: true, body: 'hello' }), commentCount: 3 },
        };
      },
    });
    open();
    await screen.findByRole('article', { name: 'Comment by Kabir' });
    await userEvent.type(screen.getByRole('textbox', { name: 'Write a comment' }), 'hello');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByText('Not sent')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.queryByText('Not sent')).not.toBeInTheDocument());
    const ids = f.mock.calls
      .filter(([, i]) => i?.method === 'POST')
      .map(([, i]) => (JSON.parse(String(i?.body)) as { clientId: string }).clientId);
    expect(ids).toHaveLength(2);
    expect(ids[0]).toBe(ids[1]);
  });

  it('gives the text back with an inline error when contact info is rejected', async () => {
    mockFetch({
      ...base(),
      'POST /api/posts/p1/comments': () => ({
        status: 400,
        body: { error: { code: 'comment_contact_info' } },
      }),
    });
    open();
    await screen.findByRole('article', { name: 'Comment by Kabir' });
    await userEvent.type(screen.getByRole('textbox', { name: 'Write a comment' }), 'call me');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/cannot contain phone numbers/);
    expect(screen.getByRole('textbox', { name: 'Write a comment' })).toHaveValue('call me');
  });

  it('disables Send while offline', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    mockFetch(base());
    open();
    await userEvent.type(await screen.findByRole('textbox', { name: 'Write a comment' }), 'hi');
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
    expect(screen.getByText(/You're offline/)).toBeInTheDocument();
    vi.restoreAllMocks();
  });

  it("offers Report comment and Block on another member's comment", async () => {
    mockFetch(base());
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Comment options' }));
    expect(screen.getByRole('button', { name: 'Report comment' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Block Kabir' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Report comment' }));
    expect(await screen.findByRole('dialog', { name: 'Report comment' })).toBeInTheDocument();
  });

  it('offers Delete on my comment and nothing on a staff comment', async () => {
    mockFetch(
      base([
        comment('m1', { mine: true, canDelete: true }),
        comment('s1', { author: { id: 'o', firstName: 'Boss', role: 'owner' } }),
      ]),
    );
    open();
    const mine = await screen.findAllByRole('article');
    expect(within(mine[0]!).getByRole('button', { name: 'Comment options' })).toBeInTheDocument();
    expect(within(mine[1]!).queryByRole('button', { name: 'Comment options' })).toBeNull();
    expect(within(mine[1]!).getByText('Staff')).toBeInTheDocument();
  });
});

function Where() {
  return <output data-testid="where">{useLocation().search}</output>;
}

describe('PostCard comments button', () => {
  it('has the count in its name and sets ?comments=<id>', async () => {
    mockFetch({});
    renderWithProviders(
      <>
        <PostCard post={makePost({ commentCount: 12 })} />
        <Where />
      </>,
    );
    const btn = screen.getByRole('button', { name: 'Comments, 12' });
    expect(btn).toBeInTheDocument();
    await userEvent.click(btn);
    expect(screen.getByTestId('where')).toHaveTextContent('?comments=p1');
  });
});
