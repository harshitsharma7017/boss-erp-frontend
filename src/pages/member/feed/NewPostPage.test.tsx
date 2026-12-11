import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IMAGE_UPLOAD_ACCEPT } from '@contract';
import { channels } from '../../../test/feedFixtures';
import { mockFetch, renderWithProviders } from '../../../test/render';
import { PrepareError } from '../../../lib/media/prepareImage';
import { uploadQueue } from '../../../lib/uploads/uploadQueue';
import NewPostPage from './NewPostPage';

const prepare = vi.hoisted(() => vi.fn());
vi.mock('../../../lib/media/prepareImage', async (orig) => ({
  ...(await orig<typeof import('../../../lib/media/prepareImage')>()),
  prepareImage: prepare,
}));

const eligible = { eligibility: { ok: true, reason: null }, channels };
const ok = () => ({ blob: new Blob(['x'], { type: 'image/webp' }), width: 864, height: 1080 });

function renderPage() {
  return renderWithProviders(
    <Routes>
      <Route path="/member/feed/new" element={<NewPostPage />} />
      <Route path="/member/feed" element={<p>feed home</p>} />
    </Routes>,
    '/member/feed/new',
  );
}
const fileInput = () =>
  screen.getByLabelText('Choose photo', { selector: 'input' }) as HTMLInputElement;

beforeEach(() => {
  vi.stubGlobal(
    'URL',
    Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} }),
  );
  mockFetch({ 'GET /api/feed/me': () => ({ body: eligible }) });
});
afterEach(() => {
  vi.restoreAllMocks();
  prepare.mockReset();
  vi.unstubAllGlobals();
});

describe('NewPostPage', () => {
  it('offers photos only: accept equals the contract list, no camera-only capture', () => {
    renderPage();
    expect(fileInput().accept).toBe(IMAGE_UPLOAD_ACCEPT.join(','));
    expect(fileInput()).not.toHaveAttribute('capture');
    expect(screen.getByText('Photos only. Location data is removed.')).toBeInTheDocument();
  });

  it('previews a prepared photo, offers crop presets and queues the post', async () => {
    prepare.mockResolvedValue(ok());
    const enqueue = vi.spyOn(uploadQueue, 'enqueue').mockResolvedValue();
    const user = userEvent.setup();
    renderPage();
    await user.upload(fileInput(), new File(['x'], 'IMG_9.jpg', { type: 'image/jpeg' }));
    expect(await screen.findByRole('img', { name: 'Preview of your photo' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Original' })).toHaveAttribute('aria-checked', 'true');
    await user.click(screen.getByRole('radio', { name: '1:1' }));
    await waitFor(() =>
      expect(prepare).toHaveBeenLastCalledWith(expect.anything(), {
        aspect: 'square',
        kind: 'post',
      }),
    );
    await user.type(screen.getByLabelText('Caption'), 'Leg day #gym');
    expect(screen.getByText('12 of 500')).toBeInTheDocument();
    await screen.findByRole('option', { name: 'Nutrition' });
    await user.selectOptions(screen.getByRole('combobox', { name: 'Channel' }), 'nutrition');
    await user.click(screen.getByRole('button', { name: 'Post' }));
    await waitFor(() => expect(enqueue).toHaveBeenCalledTimes(1));
    expect(enqueue).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'post',
        caption: 'Leg day #gym',
        channel: 'nutrition',
        width: 864,
        height: 1080,
      }),
    );
    expect(JSON.stringify(enqueue.mock.calls[0]![0])).not.toContain('IMG_9');
    expect(await screen.findByText('feed home')).toBeInTheDocument();
  });

  it('a forced video shows "Only photos can be posted." and nothing is queued', async () => {
    prepare.mockRejectedValue(new PrepareError('not_photo'));
    const enqueue = vi.spyOn(uploadQueue, 'enqueue').mockResolvedValue();
    const user = userEvent.setup({ applyAccept: false });
    renderPage();
    await user.upload(fileInput(), new File(['x'], 'clip.mp4', { type: 'video/mp4' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Only photos can be posted.');
    expect(screen.getByRole('button', { name: 'Post' })).toBeDisabled();
    expect(enqueue).not.toHaveBeenCalled();
  });

  it('HEIC and oversized photos get their own messages', async () => {
    const user = userEvent.setup({ applyAccept: false });
    renderPage();
    prepare.mockRejectedValueOnce(new PrepareError('heic'));
    await user.upload(fileInput(), new File(['x'], 'a.heic', { type: 'image/heic' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('HEIC photos are not supported');
    prepare.mockRejectedValueOnce(new PrepareError('too_large'));
    await user.upload(fileInput(), new File(['x'], 'b.jpg', { type: 'image/jpeg' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('too large'));
  });

  it('still allows posting offline and says it will post later', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    prepare.mockResolvedValue(ok());
    const user = userEvent.setup();
    renderPage();
    expect(screen.getByText("Will post when you're back online.")).toBeInTheDocument();
    await user.upload(fileInput(), new File(['x'], 'a.jpg', { type: 'image/jpeg' }));
    await screen.findByRole('img', { name: 'Preview of your photo' });
    expect(screen.getByRole('button', { name: 'Post' })).toBeEnabled();
  });

  it('has a counter and labels on every field', () => {
    renderPage();
    expect(screen.getByLabelText('Caption')).toHaveAttribute('maxlength', '500');
    expect(screen.getByText('0 of 500')).toBeInTheDocument();
  });
});
