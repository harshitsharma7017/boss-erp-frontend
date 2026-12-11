import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReportTarget } from './ReportBlockSheet';
import { ReportBlockSheet } from './ReportBlockSheet';
import { mockFetch, renderWithProviders } from '../test/render';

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

const post: ReportTarget = {
  type: 'post',
  id: 'p1',
  author: { id: 'u2', firstName: 'Kabir', role: 'member' },
};

function setup(target: ReportTarget, handlers: Parameters<typeof mockFetch>[0]) {
  const f = mockFetch(handlers);
  const onDone = vi.fn();
  const onClose = vi.fn();
  renderWithProviders(
    <ReportBlockSheet open onClose={onClose} target={target} context="feed" onDone={onDone} />,
  );
  return { f, onDone, onClose };
}

const bodyOf = (f: ReturnType<typeof mockFetch>) =>
  JSON.parse(String(f.mock.calls.find(([, i]) => i?.method === 'POST')?.[1]?.body)) as Record<
    string,
    unknown
  >;

describe('ReportBlockSheet (content)', () => {
  it('titles by target, drops "Fake profile" and offers no Block only', () => {
    setup(post, {});
    expect(screen.getByRole('dialog', { name: 'Report post' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Spam' })).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: 'Fake profile' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Block only' })).toBeNull();
    expect(screen.getByRole('checkbox', { name: 'Also block Kabir' })).toBeChecked();
  });

  it('does not offer Also block for a staff author', () => {
    setup({ ...post, author: { id: 'o', firstName: 'Boss', role: 'owner' } }, {});
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('sends the content target, shows the thanks message, and hands over on close without navigating', async () => {
    const { f, onDone } = setup(
      { ...post, type: 'comment', id: 'c1' },
      { 'POST /api/reports': () => ({ status: 201, body: { reportId: 'r1', blocked: true } }) },
    );
    expect(screen.getByRole('dialog', { name: 'Report comment' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Harassment' }));
    await userEvent.click(screen.getByRole('button', { name: 'Send report' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      "Thanks. We'll review it. You won't see it again.",
    );
    expect(bodyOf(f)).toMatchObject({
      targetType: 'comment',
      targetId: 'c1',
      reason: 'harassment',
      context: 'feed',
      alsoBlock: true,
    });
    expect(onDone).not.toHaveBeenCalled(); // the post stays under the sheet until it closes
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onDone).toHaveBeenCalledWith(
      "Thanks. We'll review it. You won't see it again.",
      'reported',
    );
  });

  it('reports "gone" when the post no longer exists', async () => {
    const { onDone } = setup(post, {
      'POST /api/reports': () => ({ status: 404, body: { error: { code: 'post_not_found' } } }),
    });
    await userEvent.click(screen.getByRole('radio', { name: 'Spam' }));
    await userEvent.click(screen.getByRole('button', { name: 'Send report' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('This post is no longer available.');
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() =>
      expect(onDone).toHaveBeenCalledWith('This post is no longer available.', 'gone'),
    );
  });
});

describe('ReportBlockSheet (member, Gym Buddy)', () => {
  it('keeps the member flow: Fake profile, Block only, sent message', async () => {
    const { onDone, f } = setup(
      { type: 'member', id: 'u2', author: { id: 'u2', firstName: 'Kabir', role: 'member' } },
      { 'POST /api/reports': () => ({ status: 201, body: { reportId: 'r1', blocked: true } }) },
    );
    expect(screen.getByRole('dialog', { name: 'Report or block Kabir' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Block only' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Fake profile' }));
    await userEvent.click(screen.getByRole('button', { name: 'Send report' }));
    await waitFor(() =>
      expect(onDone).toHaveBeenCalledWith('Report sent and Kabir blocked.', 'reported'),
    );
    expect(bodyOf(f)).toMatchObject({ targetType: 'member', alsoBlock: true });
  });
});
