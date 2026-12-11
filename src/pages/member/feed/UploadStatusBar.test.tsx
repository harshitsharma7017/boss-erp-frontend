import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UploadJob } from '../../../lib/uploads/idb';
import { uploadQueue } from '../../../lib/uploads/uploadQueue';
import { renderWithProviders } from '../../../test/render';
import { UploadStatusBar } from './UploadStatusBar';

let jobs: UploadJob[] = [];
vi.mock('../../../lib/uploads/useUploads', () => ({ useUploads: () => jobs }));

const job = (over: Partial<UploadJob>): UploadJob => ({
  clientId: 'c1',
  kind: 'post',
  blob: new Blob(['x']),
  width: 1,
  height: 1,
  caption: '',
  channel: 'general',
  status: 'queued',
  progress: 0,
  attempts: 0,
  createdAt: 1,
  ...over,
});

beforeEach(() => {
  vi.stubGlobal(
    'URL',
    Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} }),
  );
});

describe('UploadStatusBar', () => {
  it('renders nothing without jobs', () => {
    jobs = [];
    const { container } = renderWithProviders(<UploadStatusBar />);
    expect(container).toBeEmptyDOMElement();
  });

  it('announces each state politely', () => {
    jobs = [
      job({ clientId: 'a', status: 'uploading', progress: 42 }),
      job({ clientId: 'b', status: 'processing', progress: 100 }),
      job({ clientId: 'c', status: 'done' }),
      job({ clientId: 'd', status: 'waiting_online' }),
      job({ clientId: 'e', status: 'creating', kind: 'story' }),
    ];
    renderWithProviders(<UploadStatusBar />);
    const region = screen.getByRole('region', { name: 'Uploads' });
    expect(region).toHaveAttribute('aria-live', 'polite');
    expect(region).toHaveTextContent('Uploading 42%');
    expect(region).toHaveTextContent('Processing');
    expect(region).toHaveTextContent('Posted');
    expect(region).toHaveTextContent('Waiting for connection');
    expect(region).toHaveTextContent('Story Posting');
  });

  it('a rejected video fails with a message and only Discard', async () => {
    jobs = [job({ status: 'failed', error: 'unsupported_image', errorReason: 'video' })];
    const discard = vi.spyOn(uploadQueue, 'discard').mockResolvedValue();
    const user = userEvent.setup();
    renderWithProviders(<UploadStatusBar />);
    expect(screen.getByText(/Only photos can be posted\./)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Discard' }));
    expect(discard).toHaveBeenCalledWith('c1');
  });

  it('a network failure offers Retry', async () => {
    jobs = [job({ status: 'failed', error: 'network' })];
    const retry = vi.spyOn(uploadQueue, 'retry').mockImplementation(() => {});
    const user = userEvent.setup();
    renderWithProviders(<UploadStatusBar />);
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(retry).toHaveBeenCalledWith('c1');
  });
});
