import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IMAGE_UPLOAD_ACCEPT } from '@contract';
import { PrepareError } from '../../lib/media/prepareImage';
import { asRole, mockFetch, renderApp } from '../../test/render';

const prepare = vi.hoisted(() => vi.fn());
const upload = vi.hoisted(() => vi.fn());
vi.mock('../../lib/media/prepareImage', async (orig) => ({
  ...(await orig<typeof import('../../lib/media/prepareImage')>()),
  prepareImage: prepare,
}));
vi.mock('../../lib/uploads/xhrUpload', () => ({ xhrUpload: upload }));

const ok = () => ({ blob: new Blob(['x'], { type: 'image/webp' }), width: 864, height: 1080 });
const photo = () => new File(['x'], 'IMG_9.jpg', { type: 'image/jpeg' });

beforeEach(() => {
  vi.stubGlobal(
    'URL',
    Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} }),
  );
  prepare.mockResolvedValue(ok());
  upload.mockResolvedValue({ mediaId: 'm9' });
});
afterEach(() => {
  prepare.mockReset();
  upload.mockReset();
  vi.unstubAllGlobals();
});

const base = (extra: Record<string, () => { status?: number; body: unknown }> = {}) => ({
  ...asRole('owner'),
  'GET /api/auth/csrf': () => ({ body: { csrfToken: 'x' } }),
  'GET /api/admin/reports/open-count': () => ({ body: { count: 0 } }),
  'GET /api/admin/community/posts?status=all': () => ({ body: { posts: [], nextCursor: null } }),
  'GET /api/admin/community/stories': () => ({ body: { stories: [] } }),
  ...extra,
});
const bodies = (f: ReturnType<typeof mockFetch>, path: string) =>
  f.mock.calls
    .filter(([u, i]) => String(u) === path && i?.method === 'POST')
    .map(([, i]) => JSON.parse(String(i?.body)) as Record<string, unknown>);
const input = (dialog: HTMLElement) =>
  within(dialog).getByLabelText('Choose photo', { selector: 'input' }) as HTMLInputElement;

describe('StaffComposer', () => {
  it('offers images only, uploads to the admin endpoint, then publishes the post', async () => {
    const f = mockFetch(
      base({ 'POST /api/admin/posts': () => ({ status: 201, body: { post: { id: 'p1' } } }) }),
    );
    const user = userEvent.setup();
    renderApp('/admin/community');
    await user.click(await screen.findByRole('button', { name: 'New post' }));
    const dialog = await screen.findByRole('dialog', { name: 'New staff post' });
    expect(within(dialog).getByRole('heading', { name: 'New staff post' })).toHaveFocus();
    expect(input(dialog).accept).toBe(IMAGE_UPLOAD_ACCEPT.join(','));
    expect(within(dialog).getByRole('button', { name: 'Publish' })).toBeDisabled();

    await user.upload(input(dialog), photo());
    await within(dialog).findByRole('img', { name: 'Preview of your photo' });
    await user.type(within(dialog).getByLabelText('Caption'), 'Open day Saturday');
    await user.selectOptions(within(dialog).getByLabelText('Channel'), 'challenges');
    await user.click(within(dialog).getByRole('button', { name: 'Publish' }));

    await waitFor(() => expect(bodies(f, '/api/admin/posts')).toHaveLength(1));
    expect(upload).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'post', path: '/admin/media/upload' }),
    );
    expect(bodies(f, '/api/admin/posts')[0]).toEqual({
      clientId: upload.mock.calls[0]![0].clientId,
      mediaId: 'm9',
      caption: 'Open day Saturday',
      channel: 'challenges',
    });
    expect(await screen.findByText('Published.')).toBeInTheDocument();
  });

  it('a failed publish shows Retry, which reuses the same clientId and uploaded media', async () => {
    let calls = 0;
    const f = mockFetch(
      base({
        'POST /api/admin/posts': () =>
          ++calls === 1 ? { status: 500, body: {} } : { status: 201, body: { post: { id: 'p1' } } },
      }),
    );
    const user = userEvent.setup();
    renderApp('/admin/community');
    await user.click(await screen.findByRole('button', { name: 'New post' }));
    const dialog = await screen.findByRole('dialog');
    await user.upload(input(dialog), photo());
    await within(dialog).findByRole('img');
    await user.click(within(dialog).getByRole('button', { name: 'Publish' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Could not publish. Try again.',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(bodies(f, '/api/admin/posts')).toHaveLength(2));
    const [a, b] = bodies(f, '/api/admin/posts');
    expect(a!.clientId).toBe(b!.clientId);
    expect(upload).toHaveBeenCalledTimes(1);
  });

  it('shows a refusal for an unsupported file and keeps Publish disabled', async () => {
    prepare.mockRejectedValue(new PrepareError('heic'));
    const user = userEvent.setup();
    mockFetch(base());
    renderApp('/admin/community');
    await user.click(await screen.findByRole('button', { name: 'New post' }));
    const dialog = await screen.findByRole('dialog');
    await user.upload(input(dialog), photo());
    expect(await within(dialog).findByRole('alert')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Publish' })).toBeDisabled();
    expect(upload).not.toHaveBeenCalled();
  });
});

describe('ChallengeStorySheet', () => {
  it('says it replaces the current challenge and posts to the challenge endpoint', async () => {
    const f = mockFetch(
      base({
        'POST /api/admin/stories/challenge': () => ({ status: 201, body: { story: { id: 's1' } } }),
      }),
    );
    const user = userEvent.setup();
    renderApp('/admin/community');
    await user.click(await screen.findByRole('button', { name: 'New challenge story' }));
    const dialog = await screen.findByRole('dialog', { name: 'New challenge story' });
    expect(
      within(dialog).getByText('Pinned first for 24 hours. Replaces the current challenge.'),
    ).toBeInTheDocument();
    expect(within(dialog).queryByLabelText('Channel')).not.toBeInTheDocument();
    await user.upload(input(dialog), photo());
    await within(dialog).findByRole('img');
    await user.click(within(dialog).getByRole('button', { name: 'Publish' }));
    await waitFor(() => expect(bodies(f, '/api/admin/stories/challenge')).toHaveLength(1));
    expect(upload).toHaveBeenCalledWith(expect.objectContaining({ kind: 'story' }));
    expect(bodies(f, '/api/admin/stories/challenge')[0]).toEqual({
      clientId: upload.mock.calls[0]![0].clientId,
      mediaId: 'm9',
      caption: '',
    });
  });
});
