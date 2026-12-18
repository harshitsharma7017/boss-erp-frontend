import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n';
import { PreviewActionButton } from './PreviewActionSheet';
import { PreviewCode } from './PreviewCode';
import { PreviewNotice } from './PreviewNotice';
import { SampleTag } from './SampleTag';

afterEach(() => vi.useRealTimers());

describe('SampleTag and PreviewNotice', () => {
  it('say it in words', () => {
    render(
      <>
        <SampleTag />
        <PreviewNotice />
      </>,
    );
    expect(screen.getByText('Sample data')).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent(
      'Preview: the figures on this page are examples, not your data. Nothing here is saved or sent.',
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument(); // not dismissible
  });
});

describe('PreviewActionButton', () => {
  it('keeps its label, opens "Not sent" with what the button will do, and returns focus', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    render(<PreviewActionButton what="open WhatsApp">Send on WhatsApp</PreviewActionButton>);
    const opener = screen.getByRole('button', { name: 'Send on WhatsApp' });
    await user.click(opener);
    const dialog = screen.getByRole('dialog', { name: 'Not sent' });
    expect(dialog).toHaveTextContent(
      'This is a preview. Nothing was sent and no call was made. When this is live, this button will open WhatsApp.',
    );
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog', { name: 'Not sent' })).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
    expect(fetchSpy).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

describe('PreviewCode', () => {
  it('is a labelled image with a Sample overlay, drawn the same for the same seed', () => {
    const { container } = render(
      <>
        <PreviewCode seed="a" />
        <PreviewCode seed="a" />
        <PreviewCode seed="b" />
      </>,
    );
    expect(screen.getAllByRole('img', { name: 'Sample code, not valid for entry' })).toHaveLength(
      3,
    );
    expect(screen.getAllByText('Sample')).toHaveLength(3);
    const d = [...container.querySelectorAll('path')].map((p) => p.getAttribute('d'));
    expect(d[0]).toBe(d[1]);
    expect(d[0]).not.toBe(d[2]);
  });

  it('counts down in plain text and draws a new pattern every 30 s', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-18T10:00:00Z')); // a window boundary
    render(<PreviewCode />);
    const code = screen.getByRole('img');
    const first = code.getAttribute('data-window');
    const pattern = code.querySelector('path')!.getAttribute('d');
    expect(screen.getByText('New code in 30 s')).toBeInTheDocument();
    expect(screen.getByText('New code in 30 s')).not.toHaveAttribute('aria-live');
    act(() => void vi.advanceTimersByTime(10_000));
    expect(screen.getByText('New code in 20 s')).toBeInTheDocument();
    expect(code.getAttribute('data-window')).toBe(first);
    act(() => void vi.advanceTimersByTime(20_000));
    expect(code.getAttribute('data-window')).not.toBe(first);
    expect(code.querySelector('path')!.getAttribute('d')).not.toBe(pattern);
  });
});
